def transform_params(params: dict, **kwargs) -> dict:
	"""
	Трансформирует параметры согласно схеме params.
	Поддерживает как плоские, так и вложенные структуры.

	Примеры:

	1. Плоская структура:
	params = {
		"from_date": "from",
		"to_date": "to"
	}
	kwargs = {
		"from_date": "2024-06-01",
		"to_date": "2024-06-10"
	}
	Результат:
	{
		"from": "2024-06-01",
		"to": "2024-06-10"
	}

	2. Вложенная структура:
	params = {
		"DateRange": {
			"from_date": "DateTimeFrom",
			"to_date": "DateTimeTo"
		}
	}
	kwargs = {
		"from_date": "2024-06-01",
		"to_date": "2024-06-10"
	}
	Результат:
	{
		"DateRange": {
			"DateTimeFrom": "2024-06-01",
			"DateTimeTo": "2024-06-10"
		}
	}
	"""
	result = {}
	for old_key, new_key in params.items():
		if isinstance(new_key, dict):
			nested_kwargs = {k: v for k, v in kwargs.items() if k in new_key}
			nested_result = transform_params(new_key, **nested_kwargs)
			if nested_result:
				result[old_key] = nested_result
		else:
			if old_key in kwargs:
				result[new_key] = kwargs[old_key]
	return result
