import os

ADMIN_PASSWORD = os.environ["ADMIN_PASSWORD"]
SESSION_SECRET = os.environ["SESSION_SECRET"]
MONGO_URL = os.environ["MONGO_URL"]

# storage address as seen from the backend
S3_ENDPOINT = os.environ["S3_ENDPOINT"]
# storage address as seen from the browser
S3_PUBLIC_ENDPOINT = os.environ["S3_PUBLIC_ENDPOINT"]
S3_ACCESS_KEY = os.environ["S3_ACCESS_KEY"]
S3_SECRET_KEY = os.environ["S3_SECRET_KEY"]
S3_BUCKET = os.environ["S3_BUCKET"]

# origin the frontend is served from, e.g. http://localhost:5173
APP_ORIGIN = os.environ["APP_ORIGIN"]
