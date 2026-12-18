export default {
  "issuer": "https://campus.example",
  "audience": "course-api",
  "signWith": "RS256",
  "publishKeys": ["RS256"],
  "verifyWith": ["RS256"],
  "maxHeaderBytes": 4096,
  "lifetimeSeconds": 900
};
