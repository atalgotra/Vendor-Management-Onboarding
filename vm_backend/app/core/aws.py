import os
import uuid
import boto3
from botocore.exceptions import ClientError
from fastapi import UploadFile, HTTPException
from app.core.config import settings

def get_s3_client():
    return boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION
    )

async def upload_file_to_s3(file: UploadFile, vendor_id: str, doc_type: str) -> str:
    """
    Uploads a document into AWS S3 segmented by Vendor ID prefix.
    Returns a public HTTPS URL.
    """
    if not settings.AWS_ACCESS_KEY_ID:
        # Mock behavior until keys are provided
        return f"https://{settings.AWS_BUCKET_NAME}.s3.{settings.AWS_REGION}.amazonaws.com/mock/{vendor_id}/{doc_type}_{file.filename}"

    try:
        file_extension = os.path.splitext(file.filename)[1]
        unique_id = uuid.uuid4().hex[:10]
        s3_key = f"{vendor_id}/{doc_type}_{unique_id}{file_extension}"

        s3 = get_s3_client()
        s3.upload_fileobj(
            file.file,
            settings.AWS_BUCKET_NAME,
            s3_key,
            ExtraArgs={"ContentType": file.content_type or "application/octet-stream"}
        )

        # Return a proper HTTPS URL
        url = f"https://{settings.AWS_BUCKET_NAME}.s3.{settings.AWS_REGION}.amazonaws.com/{s3_key}"
        return url

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"S3 upload failed: {str(e)}")

def generate_presigned_url(s3_url: str, expiration=3600) -> str:
    """
    Translates a static S3 storage URL (or key) into a temporary Access Token link.
    Valid for 1 hour by default.
    """
    if not s3_url or not isinstance(s3_url, str) or "amazonaws.com" not in s3_url:
        return s3_url 
        
    s3_client = get_s3_client()
    try:
        # Resolve the Key:
        # 1. Normalize based on .com/ suffix
        # 2. STRIP all query parameters (?) to prevent double-signing corruption
        key_raw = s3_url.split(".com/")[-1]
        key = key_raw.split("?")[0]
        
        response = s3_client.generate_presigned_url(
            'get_object',
            Params={'Bucket': settings.AWS_BUCKET_NAME, 'Key': key},
            ExpiresIn=expiration
        )
        return response
    except Exception:
        return s3_url


