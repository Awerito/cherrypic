import smtplib
from email.message import EmailMessage

from app.core import config


def send(to: str, subject: str, body: str):
    """Send a plain text email from the Gmail account of the app."""
    message = EmailMessage()
    message["From"] = f"cherrypic <{config.GMAIL_SENDER}>"
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)
    with smtplib.SMTP("smtp.gmail.com", 587) as smtp:
        smtp.starttls()
        smtp.login(config.GMAIL_SENDER, config.GMAIL_APP_PASSWORD)
        smtp.send_message(message)
