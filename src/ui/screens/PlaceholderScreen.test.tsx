import { render, screen } from '@testing-library/react-native';

import { PlaceholderScreen } from './PlaceholderScreen';

describe('PlaceholderScreen', () => {
  it('shows the app name as a header', async () => {
    await render(<PlaceholderScreen />);
    expect(screen.getByRole('header', { name: 'Loomisy' })).toBeTruthy();
  });
});
