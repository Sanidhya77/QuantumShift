package main

import (
	"context"
	"net/url"

	mw "github.com/auth0/go-jwt-middleware/v3/jwks"
	mwv "github.com/auth0/go-jwt-middleware/v3/validator"
)

func init() { libraries["go-jwt-middleware"] = auth0 }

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
