import os

# The feature tests call the endpoints directly; the sign-in check itself is tested in test_api_auth.py.
os.environ.setdefault("FEMORA_REQUIRE_AUTH", "0")

# No test may ever reach the real MongoDB. backend/.env is loaded by `import companion`, so a developer with a
# working MONGODB_URI used to run the suite straight against the live Atlas cluster: /auth/account/delete calls
# user_data.erase(uid) for real, which deleted that uid's documents and wrote an "account_deleted" audit row on
# every run (seen as uid "u1" from test_api_auth's fake token). Removing the variable makes user_data.configured()
# False, so the cloud paths are skipped, and _db() raises the calm 503 instead of connecting. Tests that do want a
# database inject their own mongomock client (see test_user_data.py), which bypasses this check entirely.
# It is set to empty rather than removed: companion._load_env() runs on import and would put a removed variable
# back with os.environ.setdefault(), but it leaves an existing empty value alone.
os.environ["MONGODB_URI"] = ""

# The same goes for the other real keys .env may hold: no test may send email, call Gemini or Brevo, or depend on a
# webhook secret (BREVO_WEBHOOK_SECRET changes how email-code bounces are handled). Tests that need one set it.
for _secret in ("FEMORA_DATA_KEY", "FIREBASE_SERVICE_ACCOUNT", "BREVO_API_KEY", "BREVO_WEBHOOK_SECRET", "GEMINI_API_KEY",
                "OTP_SENDER_EMAIL", "GOOGLE_PLACES_API_KEY", "WHATSAPP_TOKEN"):
    os.environ[_secret] = ""


import pytest  # noqa: E402


@pytest.fixture(autouse=True)
def _fresh_rate_limits():
    """Every test starts with empty rate limits: the whole suite runs from one test client address."""
    import companion
    companion.reset_rate_limits()
    yield
