#!/bin/bash
echo "Starting container..."

if [ -z "${run_id}" ]; then echo "Error: 'run_id' environment variable is not set"; exit 1; fi
if [ -z "${code_server_password}" ]; then echo "Error: 'code_server_password' environment variable is not set"; exit 1; fi
if [ -z "${preview_endpoint}" ]; then echo "Error: 'preview_endpoint' environment variable is not set"; exit 1; fi
if [ -z "${base_url}" ]; then echo "Error: 'base_url' environment variable is not set"; exit 1; fi
if [ -z "${monitor_polling_interval}" ]; then echo "Error: 'monitor_polling_interval' environment variable is not set"; exit 1; fi

if [ "${ENABLE_RELOAD:-true}" = "true" ]; then
    RELOAD_FLAG="--reload"
    DISABLE_HOT_RELOAD_FLAG=""
else
    RELOAD_FLAG=""
    DISABLE_HOT_RELOAD_FLAG="DISABLE_HOT_RELOAD=true"
fi

if [ -f "/app/frontend/.env" ]; then
    sed -i "s|^REACT_APP_BACKEND_URL=.*|REACT_APP_BACKEND_URL=${preview_endpoint}|" "/app/frontend/.env"
fi

sed -i "s|environment=PASSWORD=\".*\"|environment=PASSWORD=\"${code_server_password}\"|" /etc/supervisor/conf.d/supervisord_code_server.conf
sed -i "s|{{RELOAD_FLAG}}|${RELOAD_FLAG}|g" /etc/supervisor/conf.d/supervisord.conf
sed -i "s|{{DISABLE_HOT_RELOAD}}|${DISABLE_HOT_RELOAD_FLAG}|g" /etc/supervisor/conf.d/supervisord.conf
sed -i "s|{{APP_URL}}|${preview_endpoint}|g" /etc/supervisor/conf.d/supervisord.conf
sed -i "s|{{INTEGRATION_PROXY_URL}}|${integration_proxy_url}|g" /etc/supervisor/conf.d/supervisord.conf

nohup ${PLUGIN_VENV_PATH}/bin/e1_monitor ${run_id} ${base_url} --interval ${monitor_polling_interval} >> /var/log/monitor.log 2>&1 &

trap 'echo "Received SIGTERM, shutting down..."; killall supervisord || true; kill -TERM $uvicorn_pid 2>/dev/null; kill -TERM $mongo_mcp_pid 2>/dev/null; exit 0' SIGTERM

mkdir -p /var/log/supervisor
( sudo service supervisor start && sudo supervisorctl reread && sudo supervisorctl update ) &

(
    while true; do
        echo "[$(date)] Starting MongoDB MCP server on port 8020..."
        MDB_MCP_CONNECTION_STRING="mongodb://localhost:27017/" mongodb-mcp-server --transport http --httpHost=0.0.0.0 --httpPort=8020 --readOnly &
        mongo_mcp_pid=$!
        wait $mongo_mcp_pid || true
        exit_code=$?
        if [ $exit_code -eq 0 ] || [ $exit_code -eq 143 ] || [ $exit_code -eq 130 ]; then break; fi
        echo "[$(date)] Restarting MongoDB MCP in 3 seconds..."
        sleep 3
    done
) &

while true; do
    ${PLUGIN_VENV_PATH}/bin/uvicorn plugins.tools.agent.server:app --host "0.0.0.0" --port 8010 --workers 1 --no-access-log &
    uvicorn_pid=$!
    wait $uvicorn_pid || true
    exit_code=$?
    if [ $exit_code -gt 128 ]; then signal=$((exit_code - 128)); echo "[$(date)] Process was killed by signal $signal"; fi
    echo "[$(date)] Restarting in 3 seconds..."
    sleep 3
done
