if __name__ == "__main__":
	# TODO:
	# 1. Load PMS connection configs
	# 2. Create objects for each PMS connection config
	# 3. Create web app for work with PushBasedDataSource (OXI)
	#   + 3.1. Implement handler for collecting data from PMS
	#   3.2. Implement routing for transform data to history data/blocks/etc
	#   3.3.(general) Implement transformer for raw data to our format
	#   3.4.(general) Implement validator for raw data from PMS
	#   3.5.(general) Implement producer for raw data to our queue
	#   3.6. Implement task_tracker for tracking task status
	#   + 3.7. Implement handler for checking results from OXI
	# 4. Create consumer for PullBasedDataSource (other PMS)
	#   4.1. Implement consumer for data from our queue
	#   4.2. Implement api client for sending requests to PMS
	#   4.3.(general) Implement transformer for data from PMS to our format
	#   4.4.(general) Implement validator for data from PMS
	#   4.5.(general) Implement producer for raw data to our queue
	...
