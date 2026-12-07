import { InteractiveWidget, WidgetInteractionController } from '../widgetInteractions';

const widget: InteractiveWidget = {
  key: 'exec::inv::widget',
  executionId: 'exec',
  invocationId: 'inv',
  widgetId: 'widget',
  interaction: { interactionId: 'interaction', revision: 3, status: 'pending' },
};
const event = (revision: number, status: string, answer: unknown = null) => ({
  type: 'interaction.updated',
  execution_id: 'exec',
  invocation_id: 'inv',
  payload: { widgetId: 'widget' },
  interaction: { interaction_id: 'interaction', revision, status, answer },
});

it('submits the interaction revision and retains accepted state per session and widget', async () => {
  const client = {
    replyToInteraction: jest.fn().mockResolvedValue({ interaction_id: 'interaction', revision: 4, status: 'answered' }),
    getSessionInteractions: jest.fn(),
  };
  const controller = new WidgetInteractionController(client);
  await controller.submit('session', widget, { selected: 'API' });
  expect(client.replyToInteraction).toHaveBeenCalledWith({
    sessionId: 'session',
    executionId: 'exec',
    interactionId: 'interaction',
    revision: 3,
    answer: { selected: 'API' },
  });
  expect(controller.state('session', widget).interaction).toEqual({
    interactionId: 'interaction',
    revision: 4,
    status: 'answered',
    answer: { selected: 'API' },
  });
  expect(controller.state('other', widget).interaction?.status).toBe('pending');
  expect(controller.state('session', { ...widget, key: 'another' }).interaction?.status).toBe('pending');
  expect(
    controller.state('session', { ...widget, interaction: { interactionId: 'interaction', revision: 5, status: 'cancelled' } }).interaction?.status
  ).toBe('cancelled');
});

it('keeps a newer observed terminal state when an older snapshot is replayed', () => {
  const controller = new WidgetInteractionController({});
  controller.observe('session', { ...widget, interaction: { interactionId: 'interaction', revision: 5, status: 'cancelled' } });
  controller.observe('session', widget);
  expect(controller.state('session', widget).interaction).toEqual({ interactionId: 'interaction', revision: 5, status: 'cancelled' });
});

it('locks duplicate submissions and leaves a retryable failure on the owning card', async () => {
  let reject!: (reason: Error) => void;
  const client = {
    replyToInteraction: jest.fn(
      () =>
        new Promise<never>((_resolve, fail) => {
          reject = fail;
        })
    ),
    getSessionInteractions: jest.fn(),
  };
  const controller = new WidgetInteractionController(client);
  const first = controller.submit('session', widget, { selected: 'API' });
  expect(controller.state('session', widget).submitting).toBe(true);
  await expect(controller.submit('session', widget, { selected: 'API' })).rejects.toThrow('already in progress');
  expect(client.replyToInteraction).toHaveBeenCalledTimes(1);
  reject(new Error('Temporary failure'));
  await expect(first).rejects.toThrow('Temporary failure');
  expect(controller.state('session', widget)).toMatchObject({ submitting: false, error: 'Temporary failure', interaction: { status: 'pending' } });
});

it('refreshes a conflict before another submission and uses the refreshed interaction revision', async () => {
  const conflict = Object.assign(new Error('Conflict'), { status: 409 });
  const client = {
    replyToInteraction: jest
      .fn()
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce({ interaction_id: 'interaction', revision: 6, status: 'answered' }),
    getSessionInteractions: jest.fn().mockResolvedValue([event(5, 'pending')]),
  };
  const controller = new WidgetInteractionController(client);
  await expect(controller.submit('session', widget, { selected: 'API' })).rejects.toBe(conflict);
  expect(client.getSessionInteractions).toHaveBeenCalledWith('session', 'exec');
  expect(controller.state('session', widget).interaction?.revision).toBe(5);
  await controller.submit('session', widget, { selected: 'API' });
  expect(client.replyToInteraction).toHaveBeenLastCalledWith(expect.objectContaining({ revision: 5 }));
});

it('does not submit again when conflict refresh fails or returns unrelated data', async () => {
  const client = {
    replyToInteraction: jest.fn().mockRejectedValue(Object.assign(new Error('Conflict'), { status: 409 })),
    getSessionInteractions: jest
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce([{ ...event(5, 'pending'), execution_id: 'other' }])
      .mockResolvedValueOnce([event(6, 'answered', { selected: 'API' })]),
  };
  const controller = new WidgetInteractionController(client);
  await expect(controller.submit('session', widget, { selected: 'API' })).rejects.toThrow('Conflict');
  await expect(controller.submit('session', widget, { selected: 'API' })).rejects.toThrow('Unable to refresh');
  await expect(controller.submit('session', widget, { selected: 'API' })).rejects.toThrow('Interaction refreshed');
  expect(client.replyToInteraction).toHaveBeenCalledTimes(1);
  expect(controller.state('session', widget).interaction).toMatchObject({ revision: 6, status: 'answered', answer: { selected: 'API' } });
});

it('rejects invalid, terminal, or unavailable submissions', async () => {
  const controller = new WidgetInteractionController({});
  await expect(controller.submit('session', widget, null)).rejects.toThrow('cannot be submitted');
  await expect(
    controller.submit('session', { ...widget, interaction: { interactionId: 'interaction', revision: 4, status: 'expired' } }, {})
  ).rejects.toThrow('cannot be submitted');
  await expect(controller.submit('session', widget, {})).rejects.toThrow('does not support');
});
