import os

# The feature tests call the endpoints directly; the sign-in check itself is tested in test_api_auth.py.
os.environ.setdefault("FEMORA_REQUIRE_AUTH", "0")
