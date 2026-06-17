import os
import redis


def get_redis():
    url = os.environ.get("REDIS_URL")
    if not url:
        return None
    return redis.from_url(url, decode_responses=True, ssl_cert_reqs=None)


def configure_session(app):
    r = get_redis()
    if r:
        from flask_session import Session
        app.config["SESSION_TYPE"]       = "redis"
        app.config["SESSION_REDIS"]      = r
        app.config["SESSION_PERMANENT"]  = False
        app.config["SESSION_USE_SIGNER"] = True
        app.config["SESSION_KEY_PREFIX"] = "nuvio:"
        Session(app)
    else:
        print("REDIS_URL nao definido — usando sessao em cookie.")
