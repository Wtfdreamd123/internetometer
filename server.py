import http.server, socketserver, urllib.request, urllib.parse, json, threading

PORT = 8000
class Proxy(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()
    def do_GET(self):
        if self.path.startswith('/api/'):
            self.send_response(200)
            self.end_headers()
            if '/api/ip' in self.path: self.wfile.write(json.dumps({'ip': self.client_address[0]}).encode())
            elif '/api/probes' in self.path:
                req = urllib.request.Request('https://yandex.ru/internet/api/v0/get-probes', headers={'Referer': 'https://yandex.ru/'})
                self.wfile.write(urllib.request.urlopen(req).read())
        elif self.path.startswith('/proxy?url='):
            url = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)['url'][0]
            with urllib.request.urlopen(url) as r:
                self.send_response(200)
                self.end_headers()
                self.wfile.write(r.read())
        else: super().do_GET()
    def do_POST(self):
        if self.path.startswith('/proxy-up?url='):
            url = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)['url'][0]
            length = int(self.headers['Content-Length'])
            data = self.rfile.read(length)
            req = urllib.request.Request(url, data=data, method='POST')
            with urllib.request.urlopen(req) as r:
                self.send_response(200)
                self.end_headers()

with socketserver.TCPServer(("", PORT), Proxy) as httpd:
    print(f"Serving at port {PORT}")
    httpd.serve_forever()
