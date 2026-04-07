"""
Gemini Context Manager для персонального AI контекста каждого tenant'а.

Обеспечивает:
1. Хранение контекста в БД (надёжно, не потеряется)
2. Кэширование в Gemini для оптимизации (переиспользование контекста)
3. Автоматическое обучение на правках пользователей
"""

import json
import logging
import requests
from datetime import datetime, timedelta
from typing import Any, Optional

from serving.config import settings
from serving.tenant.dto.schemas import TenantAIContextDTO

logger = logging.getLogger(__name__)


class GeminiContextManager:
    """
    Управляет персональным AI контекстом для каждого tenant'а.
    Использует Gemini Context Caching API для оптимизации.
    """
    
    # Gemini Context Caching API endpoints
    CACHE_API_URL = "https://generativelanguage.googleapis.com/v1beta/cachedContents"
    
    def __init__(self, api_key: str = None):
        self.api_key = api_key or settings.GEMINI_API_KEY
    
    def build_context_prompt(self, ai_context: TenantAIContextDTO) -> str:
        """
        Строит полный контекстный промпт из данных tenant'а.
        Этот промпт будет кэшироваться в Gemini.
        """
        sections = []
        
        # 1. Custom instructions
        if ai_context.custom_instructions:
            sections.append(f"""
### HOTEL-SPECIFIC INSTRUCTIONS
{ai_context.custom_instructions}
""")
        
        # 2. Known vendors
        if ai_context.known_vendors:
            vendor_lines = []
            for vendor_name, vendor_info in ai_context.known_vendors.items():
                default_cat = vendor_info.get("default_category", "N/A")
                notes = vendor_info.get("notes", "")
                vendor_lines.append(f"  - {vendor_name}: default_category={default_cat}, notes: {notes}")
            
            if vendor_lines:
                sections.append(f"""
### KNOWN VENDORS (apply these defaults)
{chr(10).join(vendor_lines)}
""")
        
        # 3. Category rules (learned mappings)
        if ai_context.category_rules:
            rules_lines = []
            for pattern, category_id in ai_context.category_rules.items():
                rules_lines.append(f"  - Pattern '{pattern}' → category_id={category_id}")
            
            if rules_lines:
                sections.append(f"""
### LEARNED CATEGORY MAPPINGS (apply these rules)
{chr(10).join(rules_lines)}
""")
        
        # 4. Learned patterns from corrections
        if ai_context.learned_patterns:
            patterns_lines = []
            for pattern_key, pattern_info in ai_context.learned_patterns.items():
                desc = pattern_info.get("description", pattern_key)
                old_val = pattern_info.get("old", "")
                new_val = pattern_info.get("new", "")
                count = pattern_info.get("count", 1)
                # Формируем чёткую инструкцию для Gemini
                patterns_lines.append(f"  - CRITICAL: For item matching '{desc}' ALWAYS use usali_category_id={new_val} (NOT {old_val}). User corrected this {count} time(s).")
            
            if patterns_lines:
                sections.append(f"""
### USER CORRECTION PATTERNS (MANDATORY - apply these first!)
These are explicit corrections made by the hotel staff. ALWAYS follow these rules:
{chr(10).join(patterns_lines[:50])}
""")
        
        # 5. Few-shot examples
        if ai_context.few_shot_examples:
            examples_text = []
            for example in ai_context.few_shot_examples[-10:]:  # Last 10 examples
                item_desc = example.get("description", "")
                category_id = example.get("usali_category_id", "")
                examples_text.append(f"""
  Input: "{item_desc}"
  Output: usali_category_id={category_id}""")
            
            if examples_text:
                sections.append(f"""
### SUCCESSFUL CLASSIFICATION EXAMPLES (follow this pattern)
{chr(10).join(examples_text)}
""")
        
        # Combine all sections
        if not sections:
            return ""
        
        context = f"""
### PERSONALIZED CONTEXT FOR THIS HOTEL ###
This context contains hotel-specific rules and learned patterns.
ALWAYS apply these rules and patterns to improve accuracy.
{chr(10).join(sections)}
### END OF PERSONALIZED CONTEXT ###
"""
        return context
    
    def create_cached_context(self, ai_context: TenantAIContextDTO) -> Optional[dict]:
        """
        Создаёт кэшированный контекст в Gemini API.
        Возвращает cache_id и время истечения.
        
        Note: Context Caching требует Gemini 1.5 Pro/Flash
        """
        context_text = self.build_context_prompt(ai_context)
        
        if not context_text or len(context_text) < 100:
            logger.info(f"Context too short for caching (tenant {ai_context.tenant_id})")
            return None
        
        try:
            # Gemini Context Caching API
            url = f"{self.CACHE_API_URL}?key={self.api_key}"
            
            # TTL - максимум 1 час для бесплатного, до 1 часа для платного
            # Для надёжности ставим 55 минут
            ttl_seconds = 55 * 60
            
            payload = {
                "model": "models/gemini-1.5-flash-001",
                "displayName": f"hotel-context-{ai_context.tenant_id}",
                "contents": [
                    {
                        "parts": [{"text": context_text}],
                        "role": "user"
                    }
                ],
                "ttl": f"{ttl_seconds}s"
            }
            
            headers = {"Content-Type": "application/json"}
            
            response = requests.post(url, headers=headers, json=payload, timeout=30)
            
            if response.status_code == 200:
                data = response.json()
                cache_name = data.get("name", "")
                expire_time = data.get("expireTime", "")
                
                logger.info(f"Created Gemini cache for tenant {ai_context.tenant_id}: {cache_name}")
                
                return {
                    "cache_id": cache_name,
                    "expires_at": datetime.utcnow() + timedelta(seconds=ttl_seconds),
                }
            else:
                logger.warning(f"Failed to create Gemini cache: {response.status_code} - {response.text}")
                return None
                
        except Exception as e:
            logger.error(f"Error creating Gemini cache: {e}")
            return None
    
    def get_or_create_cache(
        self, 
        ai_context: TenantAIContextDTO,
        force_refresh: bool = False,
    ) -> Optional[str]:
        """
        Получает существующий кэш или создаёт новый.
        Возвращает cache_id для использования в запросах.
        """
        # Проверяем не истёк ли кэш
        if not force_refresh and ai_context.gemini_cache_id:
            if ai_context.gemini_cache_expires_at:
                if ai_context.gemini_cache_expires_at > datetime.utcnow():
                    return ai_context.gemini_cache_id
        
        # Создаём новый кэш
        cache_info = self.create_cached_context(ai_context)
        
        if cache_info:
            return cache_info.get("cache_id")
        
        return None
    
    def generate_with_cache(
        self,
        cache_id: str,
        prompt: str,
    ) -> Optional[str]:
        """
        Генерация с использованием кэшированного контекста.
        """
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-001:generateContent?key={self.api_key}"
            
            payload = {
                "cachedContent": cache_id,
                "contents": [
                    {
                        "parts": [{"text": prompt}],
                        "role": "user"
                    }
                ],
                "generationConfig": {
                    "temperature": 0.1,
                    "maxOutputTokens": 8192,
                }
            }
            
            headers = {"Content-Type": "application/json"}
            
            response = requests.post(url, headers=headers, json=payload, timeout=180)
            response.raise_for_status()
            
            data = response.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]
            
        except Exception as e:
            logger.error(f"Error generating with cache: {e}")
            return None


def learn_from_correction(
    ai_context: TenantAIContextDTO,
    correction_type: str,
    old_value: Any,
    new_value: Any,
    item_description: str = None,
) -> TenantAIContextDTO:
    """
    Обучается на правке пользователя и обновляет контекст.
    
    Args:
        ai_context: Текущий контекст
        correction_type: Тип правки (category, vendor, description, etc.)
        old_value: Старое значение
        new_value: Новое значение
        item_description: Описание товара (для контекста)
    
    Returns:
        Обновлённый контекст
    """
    patterns = ai_context.learned_patterns or {}
    
    # Создаём ключ для паттерна
    if correction_type == "usali_category" and item_description:
        # Для категорий используем описание товара
        pattern_key = f"cat:{item_description[:50].lower()}"
        
        if pattern_key in patterns:
            patterns[pattern_key]["count"] = patterns[pattern_key].get("count", 1) + 1
            patterns[pattern_key]["new"] = new_value
        else:
            patterns[pattern_key] = {
                "type": "category",
                "description": item_description,
                "old": old_value,
                "new": new_value,
                "count": 1,
            }
        
        # Также добавляем в category_rules если коррекция повторяется
        if patterns[pattern_key].get("count", 0) >= 2:
            category_rules = ai_context.category_rules or {}
            category_rules[item_description[:50].lower()] = new_value
            ai_context.category_rules = category_rules
    
    elif correction_type == "vendor":
        pattern_key = f"vendor:{old_value}"
        known_vendors = ai_context.known_vendors or {}
        known_vendors[str(new_value)] = {
            "original_name": old_value,
            "corrected_name": new_value,
        }
        ai_context.known_vendors = known_vendors
    
    ai_context.learned_patterns = patterns
    ai_context.context_version = (ai_context.context_version or 0) + 1
    
    return ai_context


def add_successful_example(
    ai_context: TenantAIContextDTO,
    description: str,
    usali_category_id: int,
    vendor: str = None,
) -> TenantAIContextDTO:
    """
    Добавляет успешный пример классификации для few-shot learning.
    """
    examples = ai_context.few_shot_examples or []
    
    example = {
        "description": description[:100],  # Ограничиваем длину
        "usali_category_id": usali_category_id,
        "vendor": vendor,
        "added_at": datetime.utcnow().isoformat(),
    }
    
    examples.append(example)
    
    # Храним только последние 100 примеров
    if len(examples) > 100:
        examples = examples[-100:]
    
    ai_context.few_shot_examples = examples
    
    return ai_context

