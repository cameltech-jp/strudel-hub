import io

from PIL import Image

MAX_UPLOAD_BYTES = 20 * 1024 * 1024  # 20 MB
AVATAR_SIZE = (256, 256)
ACCEPTED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}


def validate_and_process(data: bytes) -> bytes:
    """Validate image data and produce a 256x256 WebP avatar.

    The caller is expected to send a pre-cropped square image from the
    client-side crop UI.  This function only resizes and converts to WebP.

    Raises ``ValueError`` on invalid or unsupported input.
    """
    if len(data) > MAX_UPLOAD_BYTES:
        raise ValueError(f"Image must be smaller than {MAX_UPLOAD_BYTES // (1024 * 1024)} MB")

    try:
        img = Image.open(io.BytesIO(data))
        img.verify()
        # Re-open after verify (verify advances the file pointer)
        img = Image.open(io.BytesIO(data))
    except Exception:
        raise ValueError("Invalid or unsupported image format")

    if img.format not in ("JPEG", "PNG", "WEBP", "GIF"):
        raise ValueError("Only JPEG, PNG, WebP, and GIF images are supported")

    # Convert to RGB (drop alpha for WebP compatibility, handle palette/CMYK)
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGB")
    elif img.mode == "RGBA":
        # Composite over white background
        background = Image.new("RGB", img.size, (255, 255, 255))
        background.paste(img, mask=img.split()[3])
        img = background

    img = img.resize(AVATAR_SIZE, Image.LANCZOS)

    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=95)
    return buf.getvalue()
