import aiosmtplib
from email.message import EmailMessage
from typing import Optional
import logging
from app.core.config import settings

logger = logging.getLogger(__name__)


async def send_email(
    to_email: str,
    subject: str,
    html_content: str,
    plain_text_content: Optional[str] = None
) -> bool:
    """
    Send an email using Gmail SMTP.
    Returns True if successful, False otherwise.
    """
    if not settings.SMTP_USERNAME or not settings.SMTP_PASSWORD:
        logger.error("SMTP credentials not configured")
        return False

    logger.info(f"Attempting to send email to {to_email} via {settings.SMTP_HOST}:{settings.SMTP_PORT}")

    try:
        message = EmailMessage()
        message["From"] = f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM}>"
        message["To"] = to_email
        message["Subject"] = subject

        message.set_content(plain_text_content or subject)
        message.add_alternative(html_content, subtype="html")

        logger.info(f"Sending email to {to_email} with subject: {subject}")

        # For port 587, use STARTTLS (not implicit TLS)
        # For port 465, use SSL/TLS directly
        if settings.SMTP_PORT == 587:
            await aiosmtplib.send(
                message,
                hostname=settings.SMTP_HOST,
                port=settings.SMTP_PORT,
                username=settings.SMTP_USERNAME,
                password=settings.SMTP_PASSWORD,
                use_tls=False,
                start_tls=True,
                timeout=10
            )
        else:
            await aiosmtplib.send(
                message,
                hostname=settings.SMTP_HOST,
                port=settings.SMTP_PORT,
                username=settings.SMTP_USERNAME,
                password=settings.SMTP_PASSWORD,
                use_tls=True,
                timeout=10
            )

        logger.info(f"Email sent successfully to {to_email}")
        return True

    except Exception as e:
        logger.error(f"Failed to send email to {to_email}: {type(e).__name__}: {e}")
        logger.error(f"SMTP Config - Host: {settings.SMTP_HOST}, Port: {settings.SMTP_PORT}, Username: {settings.SMTP_USERNAME}")
        return False


def create_verification_email_html(user_name: str, verification_url: str) -> str:
    """
    Create professional HTML email for email verification.
    """
    return f"""
    <!DOCTYPE html>
    <html lang="fr">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Vérifiez votre adresse email</title>
        <style>
            body {{
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                background-color: #f4f4f4;
                margin: 0;
                padding: 20px;
            }}
            .container {{
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 10px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            }}
            .header {{
                background: linear-gradient(135deg, #168A45 0%, #064E35 100%);
                padding: 30px;
                text-align: center;
            }}
            .logo {{
                color: #ffffff;
                font-size: 28px;
                font-weight: bold;
                margin: 0;
            }}
            .content {{
                padding: 40px 30px;
            }}
            h1 {{
                color: #333333;
                font-size: 24px;
                margin-bottom: 20px;
            }}
            p {{
                color: #666666;
                line-height: 1.6;
                margin-bottom: 20px;
            }}
            .button {{
                display: inline-block;
                background: linear-gradient(135deg, #168A45 0%, #064E35 100%);
                color: #ffffff;
                padding: 15px 40px;
                text-decoration: none;
                border-radius: 5px;
                font-weight: bold;
                font-size: 16px;
                margin: 20px 0;
            }}
            .button:hover {{
                background: linear-gradient(135deg, #064E35 0%, #168A45 100%);
            }}
            .footer {{
                background-color: #f8f8f8;
                padding: 20px;
                text-align: center;
                color: #999999;
                font-size: 12px;
            }}
            .alert {{
                background-color: #fff3cd;
                border-left: 4px solid #ffc107;
                padding: 15px;
                margin: 20px 0;
                border-radius: 4px;
            }}
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="logo">DFL Fresh</div>
            </div>
            <div class="content">
                <h1>Bienvenue, {user_name} !</h1>
                <p>
                    Merci de vous être inscrit sur DFL Fresh. Nous sommes ravis de vous accueillir parmi nous.
                </p>
                <p>
                    Pour activer votre compte et commencer à commander vos produits frais, veuillez vérifier votre adresse email en cliquant sur le bouton ci-dessous.
                </p>
                <center>
                    <a href="{verification_url}" class="button">VÉRIFIER MON EMAIL</a>
                </center>
                <p>
                    Ou copiez et collez ce lien dans votre navigateur :
                </p>
                <p style="word-break: break-all; color: #168A45; font-size: 14px;">
                    {verification_url}
                </p>
                <div class="alert">
                    <strong>⚠️ Important :</strong> Ce lien expire dans 30 minutes.
                </div>
                <p>
                    Si vous n'avez pas créé de compte DFL Fresh, vous pouvez ignorer cet email en toute sécurité.
                </p>
            </div>
            <div class="footer">
                <p>© 2024 DFL Fresh. Tous droits réservés.</p>
                <p>Ce message a été envoyé à votre adresse email.</p>
            </div>
        </div>
    </body>
    </html>
    """


def create_password_reset_email_html(user_name: str, reset_url: str) -> str:
    """
    Create professional HTML email for password reset.
    """
    return f"""
    <!DOCTYPE html>
    <html lang="fr">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Réinitialisation de mot de passe</title>
        <style>
            body {{
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                background-color: #f4f4f4;
                margin: 0;
                padding: 20px;
            }}
            .container {{
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 10px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            }}
            .header {{
                background: linear-gradient(135deg, #168A45 0%, #064E35 100%);
                padding: 30px;
                text-align: center;
            }}
            .logo {{
                color: #ffffff;
                font-size: 28px;
                font-weight: bold;
                margin: 0;
            }}
            .content {{
                padding: 40px 30px;
            }}
            h1 {{
                color: #333333;
                font-size: 24px;
                margin-bottom: 20px;
            }}
            p {{
                color: #666666;
                line-height: 1.6;
                margin-bottom: 20px;
            }}
            .button {{
                display: inline-block;
                background: linear-gradient(135deg, #168A45 0%, #064E35 100%);
                color: #ffffff;
                padding: 15px 40px;
                text-decoration: none;
                border-radius: 5px;
                font-weight: bold;
                font-size: 16px;
                margin: 20px 0;
            }}
            .button:hover {{
                background: linear-gradient(135deg, #064E35 0%, #168A45 100%);
            }}
            .footer {{
                background-color: #f8f8f8;
                padding: 20px;
                text-align: center;
                color: #999999;
                font-size: 12px;
            }}
            .alert {{
                background-color: #fff3cd;
                border-left: 4px solid #ffc107;
                padding: 15px;
                margin: 20px 0;
                border-radius: 4px;
            }}
            .warning {{
                background-color: #f8d7da;
                border-left: 4px solid #dc3545;
                padding: 15px;
                margin: 20px 0;
                border-radius: 4px;
            }}
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="logo">DFL Fresh</div>
            </div>
            <div class="content">
                <h1>Réinitialisation de mot de passe</h1>
                <p>
                    Bonjour {user_name},
                </p>
                <p>
                    Nous avons reçu une demande de réinitialisation de votre mot de passe pour votre compte DFL Fresh.
                </p>
                <center>
                    <a href="{reset_url}" class="button">RÉINITIALISER MON MOT DE PASSE</a>
                </center>
                <p>
                    Ou copiez et collez ce lien dans votre navigateur :
                </p>
                <p style="word-break: break-all; color: #168A45; font-size: 14px;">
                    {reset_url}
                </p>
                <div class="alert">
                    <strong>⚠️ Important :</strong> Ce lien expire dans 30 minutes.
                </div>
                <div class="warning">
                    <strong>⚠️ Sécurité :</strong> Si vous n'avez pas demandé cette réinitialisation, ignorez cet email et votre mot de passe restera inchangé.
                </div>
            </div>
            <div class="footer">
                <p>© 2024 DFL Fresh. Tous droits réservés.</p>
                <p>Ce message a été envoyé à votre adresse email.</p>
            </div>
        </div>
    </body>
    </html>
    """
