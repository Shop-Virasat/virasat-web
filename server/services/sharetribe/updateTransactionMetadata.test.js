const mockUpdateMetadata = jest.fn();

jest.mock('../../api-util/sdk', () => ({
  getIntegrationSdk: () => ({ transactions: { updateMetadata: mockUpdateMetadata } }),
}));

const updateTransactionMetadata = require('./updateTransactionMetadata');

const conflict = () => Object.assign(new Error('Conflict'), { status: 409 });
const noWait = { retryDelaysMs: [0, 0, 0] };

describe('updateTransactionMetadata', () => {
  beforeEach(() => mockUpdateMetadata.mockReset());

  it('updates the metadata', async () => {
    mockUpdateMetadata.mockResolvedValue({ status: 200 });
    await updateTransactionMetadata('tx-1', { a: 1 }, noWait);
    expect(mockUpdateMetadata).toHaveBeenCalledWith({ id: 'tx-1', metadata: { a: 1 } });
  });

  it('retries a 409 Conflict', async () => {
    mockUpdateMetadata
      .mockRejectedValueOnce(conflict())
      .mockRejectedValueOnce(conflict())
      .mockResolvedValue({ status: 200 });
    await expect(updateTransactionMetadata('tx-1', { a: 1 }, noWait)).resolves.toEqual({
      status: 200,
    });
    expect(mockUpdateMetadata).toHaveBeenCalledTimes(3);
  });

  it('gives up after the last retry', async () => {
    mockUpdateMetadata.mockRejectedValue(conflict());
    await expect(updateTransactionMetadata('tx-1', { a: 1 }, noWait)).rejects.toMatchObject({
      status: 409,
    });
    expect(mockUpdateMetadata).toHaveBeenCalledTimes(4);
  });

  it('does not retry other errors', async () => {
    mockUpdateMetadata.mockRejectedValue(Object.assign(new Error('Bad'), { status: 400 }));
    await expect(updateTransactionMetadata('tx-1', { a: 1 }, noWait)).rejects.toMatchObject({
      status: 400,
    });
    expect(mockUpdateMetadata).toHaveBeenCalledTimes(1);
  });
});
