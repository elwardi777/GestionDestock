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
    Create premium HTML email for email verification with DFL Fresh branding.
    """
    return f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify Your Email - DFL Fresh</title>
        <!--[if mso]>
        <style type="text/css">
            body, table, td {{font-family: Arial, Helvetica, sans-serif !important;}}
        </style>
        <![endif]-->
    </head>
    <body style="margin: 0; padding: 0; background-color: #F5F7F5; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #F5F7F5;">
            <tr>
                <td style="padding: 40px 20px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(19, 138, 75, 0.1);">
                        <!-- Header -->
                        <tr>
                            <td style="background: linear-gradient(135deg, #138A4B 0%, #075C3B 100%); padding: 40px 30px; text-align: center;">
                                <!-- Premium Text-based Logo -->
                                <!-- TO REPLACE WITH ACTUAL LOGO: Replace this table with: <img src="YOUR_LOGO_URL" alt="DFL Fresh Logo" style="display: block; border: 0; height: 70px; max-width: 100%; margin: 0 auto;"> -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                                    <tr>
                                        <td style="padding: 0; text-align: center;">
                                            <!-- Leaf Icon + Brand Name -->
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                                                <tr>
                                                    <td style="padding: 0; vertical-align: middle;">
                                                        <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 42px; line-height: 1; color: #E8F5E9; margin-right: 8px;">🌿</div>
                                                    </td>
                                                    <td style="padding: 0; vertical-align: middle;">
                                                        <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 36px; font-weight: 700; color: #FFFFFF; letter-spacing: 3px; line-height: 1;">
                                                            <span style="color: #FFFFFF;">DFL</span><span style="color: #E8F5E9;">Fresh</span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            </table>
                                            <!-- Tagline -->
                                            <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #E8F5E9; letter-spacing: 6px; text-transform: uppercase; margin-top: 12px; font-weight: 500;">
                                                Freshness Delivered • Quality Assured
                                            </div>
                                            <!-- Decorative Line -->
                                            <div style="width: 60px; height: 2px; background: linear-gradient(90deg, #E8F5E9 0%, transparent 100%); margin: 15px auto 0;"></div>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        <!-- Content -->
                        <tr>
                            <td style="padding: 50px 40px 40px 40px;">
                                <h1 style="margin: 0 0 20px 0; color: #138A4B; font-size: 28px; font-weight: 700; line-height: 1.3;">Welcome to DFL Fresh!</h1>
                                <p style="margin: 0 0 16px 0; color: #263238; font-size: 16px; line-height: 1.7;">Hello {user_name},</p>
                                <p style="margin: 0 0 16px 0; color: #546E7A; font-size: 16px; line-height: 1.7;">Thank you for joining DFL Fresh! We're delighted to have you as part of our community.</p>
                                <p style="margin: 0 0 30px 0; color: #546E7A; font-size: 16px; line-height: 1.7;">To activate your account and start enjoying our fresh products, please verify your email address by clicking the button below.</p>
                                <!-- CTA Button -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 30px 0;">
                                    <tr>
                                        <td style="text-align: center;">
                                            <a href="{verification_url}" style="display: inline-block; background: linear-gradient(135deg, #138A4B 0%, #075C3B 100%); color: #FFFFFF; padding: 16px 48px; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 16px; box-shadow: 0 4px 12px rgba(19, 138, 75, 0.3);">VERIFY MY EMAIL</a>
                                        </td>
                                    </tr>
                                </table>
                                <p style="margin: 30px 0 12px 0; color: #546E7A; font-size: 14px; line-height: 1.6;">If the button doesn't work, copy and paste the following link into your browser:</p>
                                <p style="margin: 0 0 30px 0; word-break: break-all; color: #138A4B; font-size: 13px; line-height: 1.5; background-color: #EAF7EF; padding: 12px; border-radius: 6px; border-left: 4px solid #138A4B;">{verification_url}</p>
                                <!-- Expiration Notice -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 25px 0; background-color: #FFF8E1; border-radius: 8px; border-left: 4px solid #FFA000;">
                                    <tr>
                                        <td style="padding: 16px 20px;">
                                            <p style="margin: 0; color: #8D6E63; font-size: 14px; line-height: 1.5;"><strong>Important:</strong> This verification link expires in 30 minutes.</p>
                                        </td>
                                    </tr>
                                </table>
                                <!-- Security Message -->
                                <p style="margin: 25px 0 0 0; color: #78909C; font-size: 14px; line-height: 1.6;">If you didn't create a DFL Fresh account, you can safely ignore this email.</p>
                            </td>
                        </tr>
                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #F5F7F5; padding: 30px 40px; text-align: center; border-top: 1px solid #E0E0E0;">
                                <p style="margin: 0 0 8px 0; color: #138A4B; font-size: 18px; font-weight: 700;">DFL Fresh</p>
                                <p style="margin: 0 0 16px 0; color: #546E7A; font-size: 14px; font-style: italic;">Freshness Delivered, Quality Assured.</p>
                                <p style="margin: 0 0 8px 0; color: #90A4AE; font-size: 12px;">Copyright © 2026 DFL Fresh. All rights reserved.</p>
                                <p style="margin: 0; color: #B0BEC5; font-size: 11px;">This message was sent to your email address.</p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """


def create_password_reset_email_html(user_name: str, reset_url: str) -> str:
    """
    Create premium HTML email for password reset with DFL Fresh branding.
    """
    return f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset Your Password - DFL Fresh</title>
        <!--[if mso]>
        <style type="text/css">
            body, table, td {{font-family: Arial, Helvetica, sans-serif !important;}}
        </style>
        <![endif]-->
    </head>
    <body style="margin: 0; padding: 0; background-color: #F5F7F5; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #F5F7F5;">
            <tr>
                <td style="padding: 40px 20px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(19, 138, 75, 0.1);">
                        <!-- Header -->
                        <tr>
                            <td style="background: linear-gradient(135deg, #138A4B 0%, #075C3B 100%); padding: 40px 30px; text-align: center;">
                                <!-- Premium Text-based Logo -->
                                <!-- TO REPLACE WITH ACTUAL LOGO: Replace this table with: <img src="YOUR_LOGO_URL" alt="DFL Fresh Logo" style="display: block; border: 0; height: 70px; max-width: 100%; margin: 0 auto;"> -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                                    <tr>
                                        <td style="padding: 0; text-align: center;">
                                            <!-- Leaf Icon + Brand Name -->
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                                                <tr>
                                                    <td style="padding: 0; vertical-align: middle;">
                                                        <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 42px; line-height: 1; color: #E8F5E9; margin-right: 8px;">🌿</div>
                                                    </td>
                                                    <td style="padding: 0; vertical-align: middle;">
                                                        <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 36px; font-weight: 700; color: #FFFFFF; letter-spacing: 3px; line-height: 1;">
                                                            <span style="color: #FFFFFF;">DFL</span><span style="color: #E8F5E9;">Fresh</span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            </table>
                                            <!-- Tagline -->
                                            <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #E8F5E9; letter-spacing: 6px; text-transform: uppercase; margin-top: 12px; font-weight: 500;">
                                                Freshness Delivered • Quality Assured
                                            </div>
                                            <!-- Decorative Line -->
                                            <div style="width: 60px; height: 2px; background: linear-gradient(90deg, #E8F5E9 0%, transparent 100%); margin: 15px auto 0;"></div>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        <!-- Content -->
                        <tr>
                            <td style="padding: 50px 40px 40px 40px;">
                                <h1 style="margin: 0 0 20px 0; color: #138A4B; font-size: 28px; font-weight: 700; line-height: 1.3;">Reset Your Password</h1>
                                <p style="margin: 0 0 16px 0; color: #263238; font-size: 16px; line-height: 1.7;">Hello {user_name},</p>
                                <p style="margin: 0 0 16px 0; color: #546E7A; font-size: 16px; line-height: 1.7;">We received a request to reset your password for your DFL Fresh account.</p>
                                <p style="margin: 0 0 30px 0; color: #546E7A; font-size: 16px; line-height: 1.7;">Click the button below to create a new password:</p>
                                <!-- CTA Button -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 30px 0;">
                                    <tr>
                                        <td style="text-align: center;">
                                            <a href="{reset_url}" style="display: inline-block; background: linear-gradient(135deg, #138A4B 0%, #075C3B 100%); color: #FFFFFF; padding: 16px 48px; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 16px; box-shadow: 0 4px 12px rgba(19, 138, 75, 0.3);">RESET PASSWORD</a>
                                        </td>
                                    </tr>
                                </table>
                                <p style="margin: 30px 0 12px 0; color: #546E7A; font-size: 14px; line-height: 1.6;">If the button doesn't work, copy and paste the following link into your browser:</p>
                                <p style="margin: 0 0 30px 0; word-break: break-all; color: #138A4B; font-size: 13px; line-height: 1.5; background-color: #EAF7EF; padding: 12px; border-radius: 6px; border-left: 4px solid #138A4B;">{reset_url}</p>
                                <!-- Expiration Notice -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 25px 0; background-color: #FFF8E1; border-radius: 8px; border-left: 4px solid #FFA000;">
                                    <tr>
                                        <td style="padding: 16px 20px;">
                                            <p style="margin: 0; color: #8D6E63; font-size: 14px; line-height: 1.5;"><strong>Important:</strong> This link expires in 30 minutes.</p>
                                        </td>
                                    </tr>
                                </table>
                                <!-- Security Message -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 25px 0; background-color: #FFEBEE; border-radius: 8px; border-left: 4px solid #D32F2F;">
                                    <tr>
                                        <td style="padding: 16px 20px;">
                                            <p style="margin: 0; color: #C62828; font-size: 14px; line-height: 1.5;"><strong>Security:</strong> If you didn't request this password reset, you can safely ignore this email. Your password will remain unchanged.</p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #F5F7F5; padding: 30px 40px; text-align: center; border-top: 1px solid #E0E0E0;">
                                <p style="margin: 0 0 8px 0; color: #138A4B; font-size: 18px; font-weight: 700;">DFL Fresh</p>
                                <p style="margin: 0 0 16px 0; color: #546E7A; font-size: 14px; font-style: italic;">Freshness Delivered, Quality Assured.</p>
                                <p style="margin: 0 0 8px 0; color: #90A4AE; font-size: 12px;">Copyright © 2026 DFL Fresh. All rights reserved.</p>
                                <p style="margin: 0; color: #B0BEC5; font-size: 11px;">This message was sent to your email address.</p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """


def create_welcome_email_html(user_name: str, login_url: str) -> str:
    """
    Create premium HTML email for welcome after successful verification with DFL Fresh branding.
    """
    return f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to DFL Fresh!</title>
        <!--[if mso]>
        <style type="text/css">
            body, table, td {{font-family: Arial, Helvetica, sans-serif !important;}}
        </style>
        <![endif]-->
    </head>
    <body style="margin: 0; padding: 0; background-color: #F5F7F5; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #F5F7F5;">
            <tr>
                <td style="padding: 40px 20px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(19, 138, 75, 0.1);">
                        <!-- Header -->
                        <tr>
                            <td style="background: linear-gradient(135deg, #138A4B 0%, #075C3B 100%); padding: 40px 30px; text-align: center;">
                                <!-- Premium Text-based Logo -->
                                <!-- TO REPLACE WITH ACTUAL LOGO: Replace this table with: <img src="YOUR_LOGO_URL" alt="DFL Fresh Logo" style="display: block; border: 0; height: 70px; max-width: 100%; margin: 0 auto;"> -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                                    <tr>
                                        <td style="padding: 0; text-align: center;">
                                            <!-- Leaf Icon + Brand Name -->
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                                                <tr>
                                                    <td style="padding: 0; vertical-align: middle;">
                                                        <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 42px; line-height: 1; color: #E8F5E9; margin-right: 8px;">🌿</div>
                                                    </td>
                                                    <td style="padding: 0; vertical-align: middle;">
                                                        <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 36px; font-weight: 700; color: #FFFFFF; letter-spacing: 3px; line-height: 1;">
                                                            <span style="color: #FFFFFF;">DFL</span><span style="color: #E8F5E9;">Fresh</span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            </table>
                                            <!-- Tagline -->
                                            <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #E8F5E9; letter-spacing: 6px; text-transform: uppercase; margin-top: 12px; font-weight: 500;">
                                                Freshness Delivered • Quality Assured
                                            </div>
                                            <!-- Decorative Line -->
                                            <div style="width: 60px; height: 2px; background: linear-gradient(90deg, #E8F5E9 0%, transparent 100%); margin: 15px auto 0;"></div>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        <!-- Content -->
                        <tr>
                            <td style="padding: 50px 40px 40px 40px;">
                                <h1 style="margin: 0 0 20px 0; color: #138A4B; font-size: 28px; font-weight: 700; line-height: 1.3;">Welcome to the DFL Fresh Family!</h1>
                                <p style="margin: 0 0 16px 0; color: #263238; font-size: 16px; line-height: 1.7;">Hello {user_name},</p>
                                <p style="margin: 0 0 16px 0; color: #546E7A; font-size: 16px; line-height: 1.7;">Congratulations! Your email has been successfully verified and your account is now active.</p>
                                <p style="margin: 0 0 30px 0; color: #546E7A; font-size: 16px; line-height: 1.7;">You're now ready to explore our wide selection of fresh, organic products delivered right to your doorstep.</p>
                                <!-- CTA Button -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 30px 0;">
                                    <tr>
                                        <td style="text-align: center;">
                                            <a href="{login_url}" style="display: inline-block; background: linear-gradient(135deg, #138A4B 0%, #075C3B 100%); color: #FFFFFF; padding: 16px 48px; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 16px; box-shadow: 0 4px 12px rgba(19, 138, 75, 0.3);">START SHOPPING</a>
                                        </td>
                                    </tr>
                                </table>
                                <!-- Features -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 35px 0;">
                                    <tr>
                                        <td style="padding: 20px; background-color: #EAF7EF; border-radius: 8px;">
                                            <p style="margin: 0 0 10px 0; color: #138A4B; font-size: 16px; font-weight: 700; text-align: center;">Why Choose DFL Fresh?</p>
                                            <ul style="margin: 0; padding-left: 20px; color: #546E7A; font-size: 14px; line-height: 1.8;">
                                                <li>Fresh, organic products sourced locally</li>
                                                <li>Fast and reliable delivery</li>
                                                <li>Competitive prices with premium quality</li>
                                                <li>Easy online ordering experience</li>
                                            </ul>
                                        </td>
                                    </tr>
                                </table>
                                <p style="margin: 25px 0 0 0; color: #78909C; font-size: 14px; line-height: 1.6;">If you have any questions, our support team is here to help. Just reply to this email!</p>
                            </td>
                        </tr>
                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #F5F7F5; padding: 30px 40px; text-align: center; border-top: 1px solid #E0E0E0;">
                                <p style="margin: 0 0 8px 0; color: #138A4B; font-size: 18px; font-weight: 700;">DFL Fresh</p>
                                <p style="margin: 0 0 16px 0; color: #546E7A; font-size: 14px; font-style: italic;">Freshness Delivered, Quality Assured.</p>
                                <p style="margin: 0 0 8px 0; color: #90A4AE; font-size: 12px;">Copyright © 2026 DFL Fresh. All rights reserved.</p>
                                <p style="margin: 0; color: #B0BEC5; font-size: 11px;">This message was sent to your email address.</p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """


def create_password_changed_email_html(user_name: str) -> str:
    """
    Create premium HTML email for password changed confirmation with DFL Fresh branding.
    """
    return f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Password Changed - DFL Fresh</title>
        <!--[if mso]>
        <style type="text/css">
            body, table, td {{font-family: Arial, Helvetica, sans-serif !important;}}
        </style>
        <![endif]-->
    </head>
    <body style="margin: 0; padding: 0; background-color: #F5F7F5; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #F5F7F5;">
            <tr>
                <td style="padding: 40px 20px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(19, 138, 75, 0.1);">
                        <!-- Header -->
                        <tr>
                            <td style="background: linear-gradient(135deg, #138A4B 0%, #075C3B 100%); padding: 40px 30px; text-align: center;">
                                <!-- Premium Text-based Logo -->
                                <!-- TO REPLACE WITH ACTUAL LOGO: Replace this table with: <img src="YOUR_LOGO_URL" alt="DFL Fresh Logo" style="display: block; border: 0; height: 70px; max-width: 100%; margin: 0 auto;"> -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                                    <tr>
                                        <td style="padding: 0; text-align: center;">
                                            <!-- Leaf Icon + Brand Name -->
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                                                <tr>
                                                    <td style="padding: 0; vertical-align: middle;">
                                                        <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 42px; line-height: 1; color: #E8F5E9; margin-right: 8px;">🌿</div>
                                                    </td>
                                                    <td style="padding: 0; vertical-align: middle;">
                                                        <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 36px; font-weight: 700; color: #FFFFFF; letter-spacing: 3px; line-height: 1;">
                                                            <span style="color: #FFFFFF;">DFL</span><span style="color: #E8F5E9;">Fresh</span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            </table>
                                            <!-- Tagline -->
                                            <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #E8F5E9; letter-spacing: 6px; text-transform: uppercase; margin-top: 12px; font-weight: 500;">
                                                Freshness Delivered • Quality Assured
                                            </div>
                                            <!-- Decorative Line -->
                                            <div style="width: 60px; height: 2px; background: linear-gradient(90deg, #E8F5E9 0%, transparent 100%); margin: 15px auto 0;"></div>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        <!-- Content -->
                        <tr>
                            <td style="padding: 50px 40px 40px 40px;">
                                <h1 style="margin: 0 0 20px 0; color: #138A4B; font-size: 28px; font-weight: 700; line-height: 1.3;">Password Successfully Changed</h1>
                                <p style="margin: 0 0 16px 0; color: #263238; font-size: 16px; line-height: 1.7;">Hello {user_name},</p>
                                <p style="margin: 0 0 16px 0; color: #546E7A; font-size: 16px; line-height: 1.7;">Your DFL Fresh account password has been successfully updated.</p>
                                <p style="margin: 0 0 30px 0; color: #546E7A; font-size: 16px; line-height: 1.7;">This change was made to ensure the security of your account. If you did not make this change, please contact our support team immediately.</p>
                                <!-- Success Box -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 30px 0; background-color: #E8F5E9; border-radius: 8px; border-left: 4px solid #138A4B;">
                                    <tr>
                                        <td style="padding: 20px;">
                                            <p style="margin: 0; color: #2E7D32; font-size: 15px; line-height: 1.6; font-weight: 600;">✓ Your password has been changed successfully</p>
                                        </td>
                                    </tr>
                                </table>
                                <!-- Security Tips -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 35px 0;">
                                    <tr>
                                        <td style="padding: 20px; background-color: #EAF7EF; border-radius: 8px;">
                                            <p style="margin: 0 0 10px 0; color: #138A4B; font-size: 16px; font-weight: 700; text-align: center;">Security Tips</p>
                                            <ul style="margin: 0; padding-left: 20px; color: #546E7A; font-size: 14px; line-height: 1.8;">
                                                <li>Use a strong, unique password</li>
                                                <li>Never share your password with anyone</li>
                                                <li>Enable two-factor authentication if available</li>
                                                <li>Change your password regularly</li>
                                            </ul>
                                        </td>
                                    </tr>
                                </table>
                                <p style="margin: 25px 0 0 0; color: #78909C; font-size: 14px; line-height: 1.6;">If you have any questions or concerns, please don't hesitate to contact our support team.</p>
                            </td>
                        </tr>
                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #F5F7F5; padding: 30px 40px; text-align: center; border-top: 1px solid #E0E0E0;">
                                <p style="margin: 0 0 8px 0; color: #138A4B; font-size: 18px; font-weight: 700;">DFL Fresh</p>
                                <p style="margin: 0 0 16px 0; color: #546E7A; font-size: 14px; font-style: italic;">Freshness Delivered, Quality Assured.</p>
                                <p style="margin: 0 0 8px 0; color: #90A4AE; font-size: 12px;">Copyright © 2026 DFL Fresh. All rights reserved.</p>
                                <p style="margin: 0; color: #B0BEC5; font-size: 11px;">This message was sent to your email address.</p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """
