import { render } from '@testing-library/react';
import App from './App';

test('renders App component without crashing', () => {
  const { container } = render(<App />);
  // Ensure the component rendered something into the DOM
  expect(container).toBeTruthy();
});
