// One login checked by the library that ASP.NET Core uses, in a new process. Prints ACCEPTED or REFUSED with the reason.
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

// BARE is for research/library-attacks: no allowed algorithm is named.
string Setting(string name) => Environment.GetEnvironmentVariable(name)!;
try
{
    using var http = new HttpClient();
    var keys = new JsonWebKeySet(await http.GetStringAsync(Setting("JWKS_URL")));
    var result = await new JsonWebTokenHandler().ValidateTokenAsync(Setting("TOKEN"), new TokenValidationParameters
    {
        ValidIssuer = Setting("ISSUER"), ValidAudience = Setting("AUDIENCE"), IssuerSigningKeys = keys.GetSigningKeys(), ValidAlgorithms = Environment.GetEnvironmentVariable("BARE") is null ? ["RS256"] : null
    });
    Console.WriteLine(result.IsValid ? "ACCEPTED" : "REFUSED " + result.Exception.GetType().Name + ": " + result.Exception.Message.Split('\n')[0]);
}
catch (Exception error) { Console.WriteLine("REFUSED " + error.GetType().Name + ": " + error.Message.Split('\n')[0]); }
