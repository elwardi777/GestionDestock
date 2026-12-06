import asyncio
from app.utils.email_service import send_email, create_verification_email_html
from app.core.config import settings

async def test_registration_email():
    print("Testing registration email...")
    print(f"SMTP_HOST: {settings.SMTP_HOST}")
    print(f"SMTP_PORT: {settings.SMTP_PORT}")
    print(f"SMTP_USERNAME: {settings.SMTP_USERNAME}")
    print(f"EMAIL_FROM: {settings.EMAIL_FROM}")

    to_email = "testuser456@example.com"
    subject = "Vérifiez votre adresse email - DFL Fresh"
    verification_url = "http://localhost:5173/verify-email?token=test123"
    html_content = create_verification_email_html("Test User", verification_url)
    plain_text = f"Veuillez vérifier votre email en cliquant sur ce lien : {verification_url}"

    print(f"Sending to: {to_email}")
    print(f"Subject: {subject}")

    try:
        result = await send_email(
            to_email=to_email,
            subject=subject,
            html_content=html_content,
            plain_text_content=plain_text
        )
        print(f"Result: {result}")
    except Exception as e:
        print(f"Exception: {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()

asyncio.run(test_registration_email())
