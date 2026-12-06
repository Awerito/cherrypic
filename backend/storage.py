from urllib.parse import quote

import boto3
from botocore.config import Config

import settings

# seconds a presigned URL stays valid
URL_TTL = 3600


def _client(endpoint: str):
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=settings.S3_ACCESS_KEY,
        aws_secret_access_key=settings.S3_SECRET_KEY,
        region_name="garage",
        # path style: the bucket goes in the URL path, not in the hostname
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
    )


# talks to the storage server over the internal network
s3 = _client(settings.S3_ENDPOINT)
# never connects: only signs URLs that the browser opens on the public address
signer = _client(settings.S3_PUBLIC_ENDPOINT)


def original_key(photo_id) -> str:
    return f"photos/{photo_id}/original"


def thumb_key(photo_id) -> str:
    return f"photos/{photo_id}/thumb.webp"


def preview_key(photo_id) -> str:
    return f"photos/{photo_id}/preview.webp"


def download(key: str, fileobj):
    """Copy an object into a writable binary file."""
    s3.download_fileobj(settings.S3_BUCKET, key, fileobj)


def put(key: str, fileobj, content_type: str):
    s3.upload_fileobj(
        fileobj, settings.S3_BUCKET, key, ExtraArgs={"ContentType": content_type}
    )


def delete(key: str):
    s3.delete_object(Bucket=settings.S3_BUCKET, Key=key)


def open_stream(key: str):
    """Open an object for reading in chunks."""
    return s3.get_object(Bucket=settings.S3_BUCKET, Key=key)["Body"]


def download_url(key: str, filename: str, ttl: int) -> str:
    """Presign a GET that makes the browser save the object as filename."""
    # RFC 5987 form, so names with spaces or accents survive
    disposition = f"attachment; filename*=UTF-8''{quote(filename)}"
    return signer.generate_presigned_url(
        "get_object",
        Params={
            "Bucket": settings.S3_BUCKET,
            "Key": key,
            "ResponseContentDisposition": disposition,
        },
        ExpiresIn=ttl,
    )


def read_url(key: str, ttl: int = URL_TTL) -> str:
    """Presign a GET of one object, valid for ttl seconds."""
    return signer.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.S3_BUCKET, "Key": key},
        ExpiresIn=ttl,
    )


def upload_url(key: str, content_type: str) -> str:
    """Presign a PUT of one object, valid only with the given Content-Type."""
    return signer.generate_presigned_url(
        "put_object",
        Params={"Bucket": settings.S3_BUCKET, "Key": key, "ContentType": content_type},
        ExpiresIn=URL_TTL,
    )


def allow_browser_uploads():
    """Let pages served from APP_ORIGIN upload straight into the bucket."""
    s3.put_bucket_cors(
        Bucket=settings.S3_BUCKET,
        CORSConfiguration={
            "CORSRules": [
                {
                    "AllowedOrigins": [settings.APP_ORIGIN],
                    "AllowedMethods": ["PUT"],
                    "AllowedHeaders": ["*"],
                }
            ]
        },
    )
