/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS launcher must keep require() for runtime compatibility */
/**
 * Backend launcher for the full-workflow E2E run.
 * Prefers nginx + php-cgi (stable on Windows); falls back to `artisan serve`.
 * DB overrides arrive through the Playwright webServer env.
 */
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const backendDir = path.resolve(__dirname, "../../backend");
const publicDir = path.join(backendDir, "public");

function findNginx() {
  if (process.env.NGINX_BIN) return process.env.NGINX_BIN;

  const root = "C:/laragon/bin/nginx";
  if (!fs.existsSync(root)) return null;

  for (const dir of fs.readdirSync(root)) {
    const bin = path.join(root, dir, "nginx.exe");
    if (fs.existsSync(bin)) return bin;
  }

  return null;
}

function findPhpCgi() {
  if (process.env.PHP_CGI_BIN) return process.env.PHP_CGI_BIN;

  const php = spawnSync("php", ["-r", "echo PHP_BINARY;"], { encoding: "utf8" });
  if (php.status !== 0 || !php.stdout) return null;

  const cgi = path.join(path.dirname(php.stdout.trim()), "php-cgi.exe");
  return fs.existsSync(cgi) ? cgi : null;
}

function startFallback() {
  console.log("[e2e-backend] nginx/php-cgi not found, using artisan serve");
  return [spawn("php", ["artisan", "serve", "--host=127.0.0.1", "--port=8000"], {
    cwd: backendDir,
    stdio: "inherit",
  })];
}

const nginx = findNginx();
const phpCgi = findPhpCgi();
const children = [];

if (nginx && phpCgi) {
  const prefix = path.join(os.tmpdir(), "datn-e2e-backend");
  const nginxConfDir = path.dirname(nginx);
  fs.mkdirSync(path.join(prefix, "conf"), { recursive: true });
  fs.mkdirSync(path.join(prefix, "logs"), { recursive: true });
  fs.mkdirSync(path.join(prefix, "temp"), { recursive: true });

  const config = `
worker_processes 1;
pid logs/nginx.pid;
error_log logs/error.log info;
events { worker_connections 1024; }
http {
    access_log logs/access.log;
    include ${path.join(nginxConfDir, "conf", "mime.types").replace(/\\/g, "/")};
    default_type application/octet-stream;
    sendfile off;
    client_body_temp_path temp/client_body;
    proxy_temp_path temp/proxy;
    fastcgi_temp_path temp/fastcgi;
    uwsgi_temp_path temp/uwsgi;
    scgi_temp_path temp/scgi;
    server {
        listen 127.0.0.1:8000;
        server_name _;
        root ${publicDir.replace(/\\/g, "/")};
        index index.php;
        location / { try_files $uri $uri/ /index.php?$query_string; }
        location ~ \\.php$ {
            include ${path.join(nginxConfDir, "conf", "fastcgi_params").replace(/\\/g, "/")};
            fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
            fastcgi_param HTTP_PROXY "";
            fastcgi_pass 127.0.0.1:9000;
        }
    }
}
`;

  fs.writeFileSync(path.join(prefix, "conf", "nginx.conf"), config, "utf8");

  children.push(
    spawn(phpCgi, ["-b", "127.0.0.1:9000"], {
      cwd: backendDir,
      stdio: "inherit",
      env: {
        ...process.env,
        PHP_FCGI_CHILDREN: "4",
        PHP_FCGI_MAX_REQUESTS: "0",
      },
    }),
  );

  children.push(
    spawn(nginx, ["-p", `${prefix.replace(/\\/g, "/")}/`, "-c", "conf/nginx.conf", "-g", "daemon off;"], {
      cwd: prefix,
      stdio: "inherit",
    }),
  );
} else {
  children.push(...startFallback());
}

const stop = () => {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(0);
};

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
