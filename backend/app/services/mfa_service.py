import pyotp
import qrcode
from io import BytesIO
import base64

class MFAService:
    
    @staticmethod
    def generate_secret(user_email: str) -> str:
        return pyotp.random_base32()
    
    @staticmethod
    def get_qr_code(secret: str, user_email: str, issuer: str = "Defend Core One") -> str:
        totp = pyotp.TOTP(secret)
        uri = totp.provisioning_uri(name=user_email, issuer_name=issuer)
        qr = qrcode.QRCode(version=1, box_size=10, border=5)
        qr.add_data(uri)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white")
        buffered = BytesIO()
        img.save(buffered, format="PNG")
        return f"data:image/png;base64,{base64.b64encode(buffered.getvalue()).decode()}"
    
    @staticmethod
    def verify_otp(secret: str, otp: str) -> bool:
        if not secret or not otp:
            return False
        try:
            return pyotp.TOTP(secret).verify(otp, valid_window=2)
        except:
            return False
