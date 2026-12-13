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
