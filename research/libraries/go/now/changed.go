// The two libraries whose interface changed between the versions tested.
package main

import (
	"context"
	"net/url"
	"os"

	mw "github.com/auth0/go-jwt-middleware/v3/jwks"
	mwv "github.com/auth0/go-jwt-middleware/v3/validator"
	"github.com/lestrrat-go/jwx/v3/jwk"
	jwxjwt "github.com/lestrrat-go/jwx/v3/jwt"
)

func jwx(ctx context.Context) error {
	if os.Getenv("LENIENT") != "" {
		jwk.Configure(jwk.WithStrictKeySetParsing(false))
	}
	keys, err := jwk.Fetch(ctx, list)
	if err != nil {
		return err
	}
	_, err = jwxjwt.Parse([]byte(token), jwxjwt.WithKeySet(keys), jwxjwt.WithIssuer(issuer), jwxjwt.WithAudience(audience))
	return err
}

func auth0(ctx context.Context) error {
	from, _ := url.Parse(issuer)
	keys, err := url.Parse(list)
	if err != nil {
		return err
	}
	provider, err := mw.NewCachingProvider(mw.WithIssuerURL(from), mw.WithCustomJWKSURI(keys))
	if err != nil {
		return err
	}
	check, err := mwv.New(mwv.WithKeyFunc(provider.KeyFunc), mwv.WithAlgorithm(mwv.RS256), mwv.WithIssuer(issuer), mwv.WithAudience(audience))
	if err != nil {
		return err
	}
	_, err = check.ValidateToken(ctx, token)
	return err
}
