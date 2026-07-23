import urllib.request, urllib.error
req = urllib.request.Request('http://localhost:8080/api/v1/sessions?per_page=50')
try:
    resp = urllib.request.urlopen(req)
    print(resp.read().decode('utf-8'))
except urllib.error.HTTPError as e:
    print(e.read().decode('utf-8'))
