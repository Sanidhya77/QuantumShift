// The two libraries whose interface changed between the versions tested.
package main

import (
	"context"
	"net/url"
	"time"

	mw "github.com/auth0/go-jwt-middleware/v2/jwks"
	mwv "github.com/auth0/go-jwt-middleware/v2/validator"
	"github.com/lestrrat-go/jwx/v2/jwk"
	jwxjwt "github.com/lestrrat-go/jwx/v2/jwt"
)

func jwx(ctx context.Context) error {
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
	provider := mw.NewCachingProvider(from, time.Minute, mw.WithCustomJWKSURI(keys))
	check, err := mwv.New(provider.KeyFunc, mwv.RS256, issuer, []string{audience})
	if err != nil {
		return err
	}
	_, err = check.ValidateToken(ctx, token)
	return err
}
