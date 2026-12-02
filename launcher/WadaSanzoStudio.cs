using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace WadaSanzoStudioApp
{
    internal static class Program
    {
        private static readonly Dictionary<string, byte[]> Assets = new Dictionary<string, byte[]>(StringComparer.Ordinal);
        private static volatile bool _running = true;
        private static long _lastActivityTicks = DateTime.UtcNow.Ticks;
        private static volatile bool _hadClientActivity = false;

        private const int PrimaryPort = 43210;

        private const string SecurityHeaders =
            "Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'\r\n" +
            "X-Content-Type-Options: nosniff\r\n" +
            "X-Frame-Options: DENY\r\n" +
            "Referrer-Policy: no-referrer\r\n" +
            "Permissions-Policy: camera=(), microphone=(), geolocation=()\r\n" +
            "Cache-Control: no-cache\r\n";

        private static void TouchActivity()
        {
            _hadClientActivity = true;
            Interlocked.Exchange(ref _lastActivityTicks, DateTime.UtcNow.Ticks);
        }

        private static void LoadEmbeddedAssets()
        {
            var asm = Assembly.GetExecutingAssembly();
            foreach (string resName in asm.GetManifestResourceNames())
            {
                using (var stream = asm.GetManifestResourceStream(resName))
                {
                    if (stream == null) continue;
                    using (var ms = new MemoryStream())
                    {
                        stream.CopyTo(ms);
                        Assets[resName] = ms.ToArray();
                    }
                }
            }
        }

        private static string GetMimeType(string route)
        {
            if (route == "/api/colors") return "application/json; charset=utf-8";
            string ext = Path.GetExtension(route).ToLowerInvariant();
            switch (ext)
            {
                case ".html": return "text/html; charset=utf-8";
                case ".css": return "text/css; charset=utf-8";
                case ".mjs":
                case ".js": return "application/javascript; charset=utf-8";
                case ".json": return "application/json; charset=utf-8";
                case ".webmanifest": return "application/manifest+json; charset=utf-8";
                case ".svg": return "image/svg+xml; charset=utf-8";
                case ".woff2": return "font/woff2";
                case ".png": return "image/png";
                case ".ico": return "image/x-icon";
                default: return "application/octet-stream";
            }
        }

        private static bool IsStudioAlreadyRunning(int port)
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/healthz");
                req.Timeout = 400;
                using (var resp = (HttpWebResponse)req.GetResponse())
                {
                    return resp.StatusCode == HttpStatusCode.OK;
                }
            }
            catch
            {
                return false;
            }
        }

        private static TcpListener StartListener(out int boundPort)
        {
            int[] preferredPorts = new[] { PrimaryPort, 43211, 43212, 43213, 43214, 0 };
            foreach (int p in preferredPorts)
            {
                try
                {
                    var listener = new TcpListener(IPAddress.Loopback, p);
                    listener.Start();
                    boundPort = ((IPEndPoint)listener.LocalEndpoint).Port;
                    return listener;
                }
                catch
                {
                    // Port busy; try next
                }
            }
            throw new InvalidOperationException("Unable to bind a local loopback port.");
        }

        private static void WriteHttpResponse(NetworkStream stream, string statusLine, string contentType, byte[] body, bool sendBody)
        {
            int len = body != null ? body.Length : 0;
            string headers =
                "HTTP/1.1 " + statusLine + "\r\n" +
                SecurityHeaders +
                "Content-Type: " + contentType + "\r\n" +
                "Content-Length: " + len + "\r\n" +
                "Connection: close\r\n\r\n";

            byte[] headerBytes = Encoding.ASCII.GetBytes(headers);
            stream.Write(headerBytes, 0, headerBytes.Length);
            if (sendBody && body != null && body.Length > 0)
            {
                stream.Write(body, 0, body.Length);
            }
            stream.Flush();
        }

        private static void HandleClient(object state)
        {
            var client = (TcpClient)state;
            using (client)
            {
                try
                {
                    client.ReceiveTimeout = 3000;
                    client.SendTimeout = 5000;
                    using (var stream = client.GetStream())
                    using (var reader = new StreamReader(stream, Encoding.ASCII, false, 1024, true))
                    {
                        string requestLine = reader.ReadLine();
                        if (string.IsNullOrEmpty(requestLine)) return;

                        string line;
                        int headerCount = 0;
                        while (!string.IsNullOrEmpty(line = reader.ReadLine()) && headerCount < 64)
                        {
                            headerCount++;
                        }

                        string[] parts = requestLine.Split(' ');
                        if (parts.Length < 2)
                        {
                            WriteHttpResponse(stream, "400 Bad Request", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Bad Request"), true);
                            return;
                        }

                        string method = parts[0].ToUpperInvariant();
                        if (method != "GET" && method != "HEAD")
                        {
                            WriteHttpResponse(stream, "405 Method Not Allowed", "application/json; charset=utf-8", Encoding.UTF8.GetBytes("{\"error\":\"Method Not Allowed\"}"), method != "HEAD");
                            return;
                        }

                        string rawTarget = parts[1];
                        int qIdx = rawTarget.IndexOf('?');
                        string rawPath = qIdx >= 0 ? rawTarget.Substring(0, qIdx) : rawTarget;
                        string decodedPath = Uri.UnescapeDataString(rawPath);

                        if (decodedPath.Contains("..") || decodedPath.Contains("\\") || decodedPath.IndexOf('\0') >= 0)
                        {
                            WriteHttpResponse(stream, "403 Forbidden", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Forbidden"), method != "HEAD");
                            return;
                        }

                        TouchActivity();

                        if (decodedPath == "/healthz" || decodedPath == "/ping")
                        {
                            WriteHttpResponse(stream, "200 OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes("{\"status\":\"ok\"}"), method != "HEAD");
                            return;
                        }

                        string key = decodedPath == "/" ? "/index.html" : decodedPath;
                        if (key == "/api/colors" && !Assets.ContainsKey("/api/colors") && Assets.ContainsKey("/data/wada-sanzo-colors.json"))
                        {
                            key = "/data/wada-sanzo-colors.json";
                        }
                        byte[] payload;
                        if (Assets.TryGetValue(key, out payload))
                        {
                            WriteHttpResponse(stream, "200 OK", GetMimeType(key), payload, method != "HEAD");
                        }
                        else
                        {
                            WriteHttpResponse(stream, "404 Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Not Found"), method != "HEAD");
                        }
                    }
                }
                catch
                {
                    // Client disconnected cleanly
                }
            }
        }

        private static string FindPreferredBrowser()
        {
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

            // Brave first, then Chrome, then Edge
            string[] candidates = new[]
            {
                Path.Combine(pf, @"BraveSoftware\Brave-Browser\Application\brave.exe"),
                Path.Combine(pf86, @"BraveSoftware\Brave-Browser\Application\brave.exe"),
                Path.Combine(local, @"BraveSoftware\Brave-Browser\Application\brave.exe"),
                Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(local, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe")
            };

            foreach (var c in candidates)
            {
                if (File.Exists(c)) return c;
            }
            return null;
        }

        private static void OpenInBrowser(string url)
        {
            string browser = FindPreferredBrowser();
            if (browser != null)
            {
                var appPsi = new ProcessStartInfo
                {
                    FileName = browser,
                    Arguments = "--app=\"" + url + "\" --window-size=1420,900",
                    UseShellExecute = false
                };
                Process.Start(appPsi);
            }
            else
            {
                Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
            }
        }

        private static bool IsSelfTestMode(string[] args)
        {
            foreach (string a in args)
            {
                if (string.Equals(a, "--self-test", StringComparison.OrdinalIgnoreCase)) return true;
            }
            return false;
        }

        [STAThread]
        private static int Main(string[] args)
        {
            bool selfTest = IsSelfTestMode(args);

            // If another instance of WadaSanzoStudio.exe is already running, just open a Brave app window to it
            if (!selfTest && IsStudioAlreadyRunning(PrimaryPort))
            {
                OpenInBrowser("http://127.0.0.1:" + PrimaryPort);
                return 0;
            }

            LoadEmbeddedAssets();
            if (!Assets.ContainsKey("/index.html") || (!Assets.ContainsKey("/api/colors") && !Assets.ContainsKey("/data/wada-sanzo-colors.json")))
            {
                MessageBox.Show(
                    "Embedded Wada Sanzo Studio assets are missing. Rebuild via launcher/build-exe.ps1.",
                    "Wada Sanzo Studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return 1;
            }

            int port;
            TcpListener listener;
            try
            {
                listener = StartListener(out port);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Could not start Wada Sanzo Studio local server:\n" + ex.Message,
                    "Wada Sanzo Studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return 1;
            }

            var acceptThread = new Thread(() =>
            {
                while (_running)
                {
                    try
                    {
                        var client = listener.AcceptTcpClient();
                        ThreadPool.QueueUserWorkItem(HandleClient, client);
                    }
                    catch
                    {
                        if (!_running) break;
                    }
                }
            });
            acceptThread.IsBackground = true;
            acceptThread.Start();

            string baseUrl = "http://127.0.0.1:" + port;

            try
            {
                if (selfTest)
                {
                    string[] routes = new[] { "/healthz", "/ping", "/", "/api/colors", "/src/main.mjs", "/styles/app.css" };
                    foreach (string route in routes)
                    {
                        var req = (HttpWebRequest)WebRequest.Create(baseUrl + route);
                        req.Timeout = 3000;
                        using (var resp = (HttpWebResponse)req.GetResponse())
                        {
                            if (resp.StatusCode != HttpStatusCode.OK) return 2;
                        }
                    }
                    return 0;
                }

                Interlocked.Exchange(ref _lastActivityTicks, DateTime.UtcNow.Ticks);
                OpenInBrowser(baseUrl);

                // Heartbeat lifecycle loop:
                // - Waits up to 35s for the browser window to connect initially.
                // - Once connected, main.mjs pings /ping every 3s.
                // - When the Brave window is closed and 12s pass with no pings, exits cleanly with zero orphan processes.
                var startedAt = DateTime.UtcNow;
                while (_running)
                {
                    Thread.Sleep(1000);
                    var now = DateTime.UtcNow;
                    var lastSeen = new DateTime(Interlocked.Read(ref _lastActivityTicks), DateTimeKind.Utc);
                    double idleSeconds = (now - lastSeen).TotalSeconds;

                    if (_hadClientActivity && idleSeconds >= 12.0)
                    {
                        break;
                    }
                    if (!_hadClientActivity && (now - startedAt).TotalSeconds >= 35.0)
                    {
                        break;
                    }
                }
                return 0;
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Unable to launch Wada Sanzo Studio:\n" + ex.Message,
                    "Wada Sanzo Studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return 1;
            }
            finally
            {
                _running = false;
                try { listener.Stop(); } catch { }
            }
        }
    }
}
