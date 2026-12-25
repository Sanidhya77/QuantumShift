package main

import (
	"context"
	"os"

	"github.com/lestrrat-go/jwx/v3/jwk"
	jwxjwt "github.com/lestrrat-go/jwx/v3/jwt"
)

func init() { libraries["jwx"] = jwx }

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
