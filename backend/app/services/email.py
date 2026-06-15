import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.core.config import settings

logger = logging.getLogger("uvicorn.error")


def _build_welcome_html(
    email: str,
    password: str,
    company_name: str,
    full_name: str | None,
    app_url: str,
) -> str:
    greeting = f"Hola{', ' + full_name if full_name else ''},"
    return f"""<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Inter,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

        <!-- Header -->
        <tr>
          <td style="background:#1E3A5F;padding:32px 40px;text-align:center;">
            <p style="margin:0;font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;">Apralize</p>
            <p style="margin:6px 0 0;font-size:13px;color:#93c5fd;">Consultoría de Procesos</p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 8px;font-size:15px;color:#1e293b;">{greeting}</p>
            <p style="margin:0 0 24px;font-size:15px;color:#475569;line-height:1.6;">
              Te damos la bienvenida al portal de diagnóstico de <strong style="color:#1E3A5F;">{company_name}</strong>.
              Ya puedes acceder a tu informe con las siguientes credenciales:
            </p>

            <!-- Credentials box -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:28px;">
              <tr>
                <td style="padding:20px 24px;">
                  <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:0.8px;">Tus credenciales de acceso</p>
                  <table cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="padding:4px 0;font-size:13px;color:#64748b;width:90px;">Usuario</td>
                      <td style="padding:4px 0;font-size:14px;font-weight:600;color:#1e293b;">{email}</td>
                    </tr>
                    <tr>
                      <td style="padding:4px 0;font-size:13px;color:#64748b;">Contraseña</td>
                      <td style="padding:4px 0;font-size:14px;font-weight:600;color:#1e293b;font-family:monospace;">{password}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <!-- CTA Button -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
              <tr>
                <td align="center">
                  <a href="{app_url}" style="display:inline-block;background:#1E3A5F;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:14px 36px;border-radius:10px;">
                    Acceder al portal →
                  </a>
                </td>
              </tr>
            </table>

            <p style="margin:0;font-size:13px;color:#94a3b8;line-height:1.6;">
              Si tienes algún problema para acceder, responde a este email y te ayudaremos.
            </p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 40px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#94a3b8;">
              Este email fue enviado automáticamente por Apralize · <a href="{app_url}" style="color:#3B82F6;text-decoration:none;">{app_url}</a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>"""


def send_welcome_email(
    to_email: str,
    password: str,
    company_name: str,
    full_name: str | None = None,
) -> None:
    """
    Send a welcome email to a new client user.
    Silently logs and returns on failure — never raises.
    Requires SMTP_HOST, SMTP_USER, SMTP_PASSWORD to be configured in settings.
    """
    if not settings.SMTP_HOST or not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        logger.warning("send_welcome_email: SMTP not configured — skipping email to %s", to_email)
        return

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = f"Tu acceso a {company_name} está listo — Apralize"
        msg["From"] = f"Apralize <{settings.SMTP_FROM}>"
        msg["To"] = to_email

        html = _build_welcome_html(
            email=to_email,
            password=password,
            company_name=company_name,
            full_name=full_name,
            app_url=settings.FRONTEND_URL,
        )
        msg.attach(MIMEText(html, "html", "utf-8"))

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            server.ehlo()
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM, to_email, msg.as_string())

        logger.info("Welcome email sent to %s", to_email)

    except Exception as exc:  # noqa: BLE001
        logger.error("Failed to send welcome email to %s: %s", to_email, exc)
