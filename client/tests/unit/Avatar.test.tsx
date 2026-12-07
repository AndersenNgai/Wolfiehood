import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Avatar, { initials } from '../../src/components/Avatar';

describe('Avatar', () => {
  it('uses initials for names and a fallback for guests', () => {
    expect(initials('  Jane Doe ')).toBe('JD');
    render(<Avatar username={null} avatarUrl={null} />);
    expect(screen.getByText('?')).toBeInTheDocument();
  });

  it('renders an uploaded avatar with useful alternative text', () => {
    render(<Avatar username="Jane Doe" avatarUrl="/avatar.png" />);
    expect(screen.getByRole('img', { name: 'Jane Doe' })).toHaveAttribute('src', '/avatar.png');
  });
});
