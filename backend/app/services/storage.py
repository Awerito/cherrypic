from urllib.parse import quote

import boto3
from botocore.config import Config

from app.core import config

# seconds a presigned URL stays valid
URL_TTL = 3600


def _client(endpoint: str):
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=config.S3_ACCESS_KEY,
        aws_secret_access_key=config.S3_SECRET_KEY,
        region_name="garage",
        # path style: the bucket goes in the URL path, not in the hostname
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
    )


# talks to the storage server over the internal network
s3 = _client(config.S3_ENDPOINT)
# never connects: only signs URLs that the browser opens on the public address
signer = _client(config.S3_PUBLIC_ENDPOINT)


def original_key(photo_id) -> str:
    return f"photos/{photo_id}/original"


def thumb_key(photo_id) -> str:
    return f"photos/{photo_id}/thumb.webp"


def preview_key(photo_id) -> str:
    return f"photos/{photo_id}/preview.webp"


def protected_thumb_key(photo_id) -> str:
    return f"photos/{photo_id}/protected-thumb.webp"


def protected_preview_key(photo_id) -> str:
    return f"photos/{photo_id}/protected-preview.webp"


# the ZIP of a purchase while it waits to be paid: Garage drops it a day on
PENDING_ZIPS = "pending/"


def pending_zip_key(order_token: str) -> str:
    return f"{PENDING_ZIPS}{order_token}.zip"


def bought_zip_key(order_token: str) -> str:
    """The ZIP of a paid purchase, kept apart from the photos it was made of."""
    return f"orders/{order_token}.zip"


def expire_pending_zips():
    """Have Garage delete, at its daily round, the ZIPs left unpaid a day.

    It is the only lifecycle rule of the bucket: setting it replaces any other.
    """
    s3.put_bucket_lifecycle_configuration(
        Bucket=config.S3_BUCKET,
        LifecycleConfiguration={
            "Rules": [
                {
                    "ID": "unpaid-zips",
                    "Status": "Enabled",
                    "Filter": {"Prefix": PENDING_ZIPS},
                    "Expiration": {"Days": 1},
                }
            ]
        },
    )


def copy(source: str, key: str):
    """Copy an object inside the bucket: its bytes never leave the storage."""
    s3.copy({"Bucket": config.S3_BUCKET, "Key": source}, config.S3_BUCKET, key)


def allow_browser_access():
    """
    Let pages served from APP_ORIGIN upload straight into the bucket and read
    what they fetch from it. Reading still takes a presigned URL.
    """
    s3.put_bucket_cors(
        Bucket=config.S3_BUCKET,
        CORSConfiguration={
            "CORSRules": [
                {
                    "AllowedOrigins": [config.APP_ORIGIN],
                    "AllowedMethods": ["PUT", "GET"],
                    "AllowedHeaders": ["*"],
                }
            ]
        },
    )


def download(key: str, fileobj):
    """Copy an object into a writable binary file."""
    s3.download_fileobj(config.S3_BUCKET, key, fileobj)


def open_stream(key: str):
    """Open an object for reading in chunks."""
    return s3.get_object(Bucket=config.S3_BUCKET, Key=key)["Body"]


def put(key: str, fileobj, content_type: str):
    s3.upload_fileobj(
        fileobj, config.S3_BUCKET, key, ExtraArgs={"ContentType": content_type}
    )


def delete(key: str):
    s3.delete_object(Bucket=config.S3_BUCKET, Key=key)


def delete_many(keys: list[str]):
    """Delete objects, in the batches of 1000 that S3 takes per request."""
    for start in range(0, len(keys), 1000):
        batch = [{"Key": key} for key in keys[start : start + 1000]]
        s3.delete_objects(
            Bucket=config.S3_BUCKET, Delete={"Objects": batch, "Quiet": True}
        )


def upload_url(key: str, content_type: str) -> str:
    """Presign a PUT of one object, valid only with the given Content-Type."""
    return signer.generate_presigned_url(
        "put_object",
        Params={"Bucket": config.S3_BUCKET, "Key": key, "ContentType": content_type},
        ExpiresIn=URL_TTL,
    )


def read_url(key: str, ttl: int = URL_TTL) -> str:
    """Presign a GET of one object, valid for ttl seconds."""
    return signer.generate_presigned_url(
        "get_object",
        Params={"Bucket": config.S3_BUCKET, "Key": key},
        ExpiresIn=ttl,
    )


def download_url(key: str, filename: str, ttl: int) -> str:
    """Presign a GET that makes the browser save the object as filename."""
    # RFC 5987 form, so names with spaces or accents survive
    disposition = f"attachment; filename*=UTF-8''{quote(filename)}"
    return signer.generate_presigned_url(
        "get_object",
        Params={
            "Bucket": config.S3_BUCKET,
            "Key": key,
            "ResponseContentDisposition": disposition,
        },
        ExpiresIn=ttl,
    )
