import React from 'react';
import { render, screen } from '@testing-library/react';
import CometLanding from './WhoWeAre';

jest.mock('../../../assets/frames/IMAGE1.png', () => 'IMAGE1.png');
jest.mock('../../../assets/speakers/video.mp4', () => 'video.mp4');

test('renders WHO WE ARE heading', () => {
  render(<CometLanding />);
  const heading = screen.getByText(/who we are/i);
  expect(heading).toBeInTheDocument();
});