import { render, screen } from '@testing-library/react';
import Main from './Main';

test('renders mock interview titles', () => {
  render(<Main />);
  // Verify that each mock interview title is present in the document
  expect(screen.getByText(/TradeStorm/i)).toBeInTheDocument();
  expect(screen.getByText(/POWERPLAY DRAFT/i)).toBeInTheDocument();
  expect(screen.getByText(/ADSAVVY/i)).toBeInTheDocument();
});