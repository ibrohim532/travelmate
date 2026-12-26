import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthenticationRegistry, OidcAccountResolver, type OAuthTokens, type OidcProfile, type OidcResolveContext } from '@nestjs/authentication';
import { UsersService } from './users.service.js';

@Injectable()
export class GoogleAccountResolver extends OidcAccountResolver {
  constructor(private readonly users: UsersService, registry: AuthenticationRegistry) {
    super();
    registry.registerHandler('oidc', this);
  }

  resolveUser(profile: OidcProfile, _tokens: OAuthTokens, { linkTo }: OidcResolveContext) {
    const known = this.users.findByGoogle(profile.subject);

    if (linkTo) {
      if (known && known.id !== linkTo.id) throw new ConflictException('google_taken');
      const user = this.users.findById(linkTo.id);
      return user ? this.users.update(user, { googleSub: profile.subject }) : null;
    }

    if (known) return known;
    if (!profile.email || !profile.emailVerified) throw new ForbiddenException('email_unverified');

    // Parol bilan ochilgan akkauntni avtomatik ulamaymiz: emaili tasdiqlanmagan,
    // birov sizdan oldin shu email bilan ro'yxatdan o'tgan bo'lishi mumkin.
    if (this.users.findByEmail(profile.email)) throw new ConflictException('use_password');

    return this.users.create({
      email: profile.email,
      name: (profile.name || profile.email.split('@')[0]).slice(0, 60),
      avatar: profile.picture,
      googleSub: profile.subject,
    });
  }
}
