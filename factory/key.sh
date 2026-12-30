#!/bin/sh
# Stops at once if the DeepSeek key is missing, refused or out of credit. Agents would retry for a long time.
[ -n "${DEEPSEEK_API_KEY:-}" ] || { echo "Add the DEEPSEEK_API_KEY secret first."; exit 1; }
reply=$(printf 'Authorization: Bearer %s' "$DEEPSEEK_API_KEY" |
  curl -sS --max-time 30 -w '\nHTTP %{http_code}' -H @- "${DEEPSEEK_URL:-https://api.deepseek.com}/user/balance")
case $reply in
  *'"is_available":true'*'HTTP 200') echo "The DeepSeek key works." ;;
  *'"is_available":false'*) echo "The DeepSeek key works, but the account has no credit."; exit 1 ;;
  *'HTTP 401') echo "DeepSeek refused the key. Save a valid one as the DEEPSEEK_API_KEY secret."; exit 1 ;;
  *) echo "Could not check the DeepSeek key: $(printf '%s' "$reply" | tail -n 1)"; exit 1 ;;
esac
