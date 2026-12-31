import { describe, expect, it, jest } from '@jest/globals';
import {
  render,
  screen,
  fireEvent,
} from '@testing-library/react-native';

import { AppButton } from '../src/components/ui/app-button';

describe('AppButton', () => {
  it('renders its label', async () => {
    await render(
      <AppButton
        label="Continue"
        onPress={jest.fn()}
      />,
    );

    expect(
      screen.getByText('Continue'),
    ).toBeTruthy();
  });

  it('calls the press handler', async () => {
    const onPress = jest.fn();

    await render(
      <AppButton
        label="Continue"
        onPress={onPress}
      />,
    );

    await fireEvent.press(
      screen.getByRole('button'),
    );

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not respond when disabled', async () => {
    const onPress = jest.fn();

    await render(
      <AppButton
        label="Continue"
        onPress={onPress}
        disabled
      />,
    );

    await fireEvent.press(
      screen.getByRole('button'),
    );

    expect(onPress).not.toHaveBeenCalled();
  });
});
