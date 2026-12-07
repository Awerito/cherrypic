import asyncio

from app.core import config
from tests.reset import reset_stores

# this script empties the database and the bucket it is pointed at: refuse to
# run against any that is not the end-to-end suite's own
assert config.MONGO_DB.endswith("_e2e"), f"not an e2e database: {config.MONGO_DB}"
assert config.S3_BUCKET.endswith("-e2e"), f"not an e2e bucket: {config.S3_BUCKET}"

asyncio.run(reset_stores())
