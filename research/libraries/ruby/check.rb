# One login checked by one Ruby library, in a new process. Prints ACCEPTED or REFUSED with the reason.
require 'json'
require 'net/http'

LIST, ISSUER, AUDIENCE, TOKEN = ENV.values_at('JWKS_URL', 'ISSUER', 'AUDIENCE', 'TOKEN')
# BARE is for research/library-attacks: no algorithm is named, and no claim checks are written here.
BARE = ENV.key?('BARE')
text = Net::HTTP.get(URI(LIST))
begin
  case ENV['LIBRARY']
  when 'ruby-jwt'
    require 'jwt'
    JWT.decode(TOKEN, nil, true, **(BARE ? {} : { algorithms: ['RS256'] }), jwks: JSON.parse(text, symbolize_names: true), iss: ISSUER, verify_iss: true, aud: AUDIENCE, verify_aud: true)
  when 'json-jwt'
    require 'json/jwt'
    claims = JSON::JWT.decode(TOKEN, JSON::JWK::Set.new(JSON.parse(text)), *(BARE ? [] : [:RS256]))
    raise 'wrong claims' unless BARE || claims[:iss] == ISSUER && Array(claims[:aud]).include?(AUDIENCE) && claims[:exp] > Time.now.to_i
  end
  puts 'ACCEPTED'
rescue StandardError => error
  puts "REFUSED #{error.class}: #{error.message.lines.first&.strip}"
end
