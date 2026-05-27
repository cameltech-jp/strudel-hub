import asyncio
import logging

from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Content, Email, Mail, To

from strudel_hub.config import APP_BASE_URL, EMAIL_FROM, SENDGRID_API_KEY

logger = logging.getLogger(__name__)


def _build_email_html(
    *, title: str, body: str, cta_label: str, cta_url: str, footer: str
) -> str:
    return f"""\
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;">
    <tr><td align="center">
      <table width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;padding:40px;border:1px solid #e4e4e7;">
        <tr><td style="text-align:center;padding-bottom:24px;">
          <span style="font-size:24px;font-weight:700;color:#18181b;">Strudel<span style="color:#7c3aed;">Hub</span></span>
        </td></tr>
        <tr><td style="text-align:center;padding-bottom:16px;">
          <p style="font-size:16px;color:#27272a;margin:0;">{title}</p>
        </td></tr>
        <tr><td style="text-align:center;padding-bottom:24px;">
          <p style="font-size:14px;color:#71717a;margin:0;line-height:1.5;">
            {body}
          </p>
        </td></tr>
        <tr><td style="text-align:center;padding-bottom:24px;">
          <a href="{cta_url}"
             style="display:inline-block;padding:12px 32px;background:#7c3aed;color:#ffffff;
                    font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;">
            {cta_label}
          </a>
        </td></tr>
        <tr><td style="text-align:center;">
          <p style="font-size:12px;color:#a1a1aa;margin:0;">
            {footer}
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


def _build_confirmation_html(confirm_url: str) -> str:
    return _build_email_html(
        title="Confirm your email address",
        body="Click the button below to verify your email and activate your account. This link expires in 24 hours.",
        cta_label="Confirm email",
        cta_url=confirm_url,
        footer="If you didn&#39;t create an account, you can safely ignore this email.",
    )


def _build_password_reset_html(reset_url: str) -> str:
    return _build_email_html(
        title="Reset your password",
        body="Click the button below to set a new password for your account. This link expires in 1 hour.",
        cta_label="Reset password",
        cta_url=reset_url,
        footer="If you didn&#39;t request a password reset, you can safely ignore this email.",
    )


async def send_password_reset_email(to_email: str, token: str) -> None:
    reset_url = f"{APP_BASE_URL}/reset-password?token={token}"

    if not SENDGRID_API_KEY:
        logger.warning(
            "SENDGRID_API_KEY not set — skipping password reset email to %s",
            to_email,
        )
        logger.info("Password reset URL: %s", reset_url)
        return

    html = _build_password_reset_html(reset_url)
    message = Mail(
        from_email=Email(EMAIL_FROM),
        to_emails=To(to_email),
        subject="Reset your StrudelHub password",
        html_content=Content("text/html", html),
    )

    client = SendGridAPIClient(SENDGRID_API_KEY)
    loop = asyncio.get_running_loop()
    try:
        await loop.run_in_executor(None, client.send, message)
        logger.info("Password reset email sent to %s", to_email)
    except Exception:
        logger.exception("Failed to send password reset email to %s", to_email)


async def send_confirmation_email(to_email: str, token: str) -> None:
    confirm_url = f"{APP_BASE_URL}/confirm-email?token={token}"

    if not SENDGRID_API_KEY:
        logger.warning(
            "SENDGRID_API_KEY not set — skipping confirmation email to %s",
            to_email,
        )
        logger.info("Confirmation URL: %s", confirm_url)
        return

    html = _build_confirmation_html(confirm_url)
    message = Mail(
        from_email=Email(EMAIL_FROM),
        to_emails=To(to_email),
        subject="Confirm your StrudelHub account",
        html_content=Content("text/html", html),
    )

    client = SendGridAPIClient(SENDGRID_API_KEY)
    loop = asyncio.get_running_loop()
    try:
        await loop.run_in_executor(None, client.send, message)
        logger.info("Confirmation email sent to %s", to_email)
    except Exception:
        logger.exception("Failed to send confirmation email to %s", to_email)
