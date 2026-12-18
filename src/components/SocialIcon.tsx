import {
  Globe,
  Linkedin,
  Github,
  Facebook,
  Twitter,
  Instagram,
  Youtube,
  MessageCircle,
  Send,
  Link2,
} from 'lucide-react';
import { SocialPlatform } from '../config/profileConfig';

interface SocialIconProps {
  platform: SocialPlatform;
  className?: string;
}

export function SocialIcon({ platform, className = 'h-[18px] w-[18px]' }: SocialIconProps) {
  switch (platform) {
    case 'website':
      return <Globe className={className} />;
    case 'linkedin':
      return <Linkedin className={className} />;
    case 'github':
      return <Github className={className} />;
    case 'facebook':
      return <Facebook className={className} />;
    case 'x':
      return <Twitter className={className} />;
    case 'instagram':
      return <Instagram className={className} />;
    case 'youtube':
      return <Youtube className={className} />;
    case 'whatsapp':
      return <MessageCircle className={className} />;
    case 'telegram':
      return <Send className={className} />;
    default:
      return <Link2 className={className} />;
  }
}

export const SOCIAL_PLATFORM_OPTIONS: { value: SocialPlatform; label: string }[] = [
  { value: 'website', label: 'Website' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'github', label: 'GitHub' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'x', label: 'X / Twitter' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'link', label: 'Custom Link' },
];
