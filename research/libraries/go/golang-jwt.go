package main

import (
	"context"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/golang-jwt/jwt/v5"
)

func init() { libraries["golang-jwt"] = golangJWT }

func golangJWT(ctx context.Context) error {
	keys, err := keyfunc.NewDefaultCtx(ctx, []string{list})
	if err != nil {
		return err
	}
	rules := []jwt.ParserOption{jwt.WithIssuer(issuer), jwt.WithAudience(audience)}
	if !bare {
		rules = append(rules, jwt.WithValidMethods([]string{"RS256"}))
	}
	_, err = jwt.Parse(token, keys.Keyfunc, rules...)
	return err
}
