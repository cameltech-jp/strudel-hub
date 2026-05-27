import asyncio
import logging
import uuid

import boto3
from botocore.exceptions import ClientError

from strudel_hub.config import AVATAR_BUCKET_NAME, AVATAR_BUCKET_REGION

logger = logging.getLogger(__name__)

_s3_client = None


def _get_client():
    global _s3_client
    if _s3_client is None:
        _s3_client = boto3.client("s3", region_name=AVATAR_BUCKET_REGION)
    return _s3_client


async def upload_avatar(user_id: uuid.UUID, data: bytes) -> str:
    """Upload avatar image to S3 and return the object key."""
    if not AVATAR_BUCKET_NAME:
        raise RuntimeError("AVATAR_BUCKET_NAME is not configured")

    key = f"avatars/{user_id}/{uuid.uuid4().hex[:8]}.webp"
    loop = asyncio.get_running_loop()
    try:
        await loop.run_in_executor(
            None,
            lambda: _get_client().put_object(
                Bucket=AVATAR_BUCKET_NAME,
                Key=key,
                Body=data,
                ContentType="image/webp",
            ),
        )
    except Exception as exc:
        logger.exception("Failed to upload avatar to S3")
        raise RuntimeError(f"Failed to upload avatar") from exc
    return key


async def delete_avatar(key: str) -> None:
    """Delete an avatar object from S3. Logs errors but does not raise."""
    if not AVATAR_BUCKET_NAME or not key:
        return

    loop = asyncio.get_running_loop()
    try:
        await loop.run_in_executor(
            None,
            lambda: _get_client().delete_object(
                Bucket=AVATAR_BUCKET_NAME,
                Key=key,
            ),
        )
    except ClientError:
        logger.exception("Failed to delete avatar %s from S3", key)
