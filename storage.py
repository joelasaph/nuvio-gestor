import os
import cloudinary
import cloudinary.uploader


def configure_cloudinary():
    cloudinary.config(
        cloud_name = os.environ.get("CLOUDINARY_CLOUD_NAME"),
        api_key    = os.environ.get("CLOUDINARY_API_KEY"),
        api_secret = os.environ.get("CLOUDINARY_API_SECRET"),
        secure     = True,
    )


def upload_avatar(file_bytes, user_id):
    configure_cloudinary()
    result = cloudinary.uploader.upload(
        file_bytes,
        public_id      = f"nuvio/avatar_{user_id}",
        overwrite      = True,
        transformation = [{"width": 200, "height": 200, "crop": "fill", "gravity": "face"}],
        format         = "webp",
    )
    return result["secure_url"]


def delete_avatar(user_id):
    configure_cloudinary()
    cloudinary.uploader.destroy(f"nuvio/avatar_{user_id}")
