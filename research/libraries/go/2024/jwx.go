package main

import (
	"context"

	"github.com/lestrrat-go/jwx/v2/jwk"
	jwxjwt "github.com/lestrrat-go/jwx/v2/jwt"
)

func init() { libraries["jwx"] = jwx }

func jwx(ctx context.Context) error {
	keys, err := jwk.Fetch(ctx, list)
	if err != nil {
		return err
	}
	_, err = jwxjwt.Parse([]byte(token), jwxjwt.WithKeySet(keys), jwxjwt.WithIssuer(issuer), jwxjwt.WithAudience(audience))
	return err
}
