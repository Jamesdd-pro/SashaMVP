import asyncio
from contextlib import asynccontextmanager

from faststream import ContextRepo, FastStream
from faststream.kafka import KafkaBroker

from data_sources.adapters import orm
from data_sources.config import settings
from data_sources.entrypoints.messaging.handlers import router
from data_sources.service_layer.configs_manager import DataSourcesManager

broker = KafkaBroker([settings.KAFKA_BOOTSTRAP_SERVER])


@asynccontextmanager
async def lifespan(context: ContextRepo):
	try:
		orm.start_mappers()

		data_sources = await DataSourcesManager().get_all_configs()

		context.set_global("data_sources", data_sources)

		yield
	except Exception as e:
		print(f"Ошибка при запуске приложения: {e}")
		raise e

	context.clear()


app = FastStream(broker, lifespan=lifespan)
broker.include_router(router)


async def main():
	await app.run()


if __name__ == "__main__":
	asyncio.run(main())
