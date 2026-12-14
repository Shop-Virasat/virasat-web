import React from 'react';
import '@testing-library/jest-dom';
import { Form as FinalForm } from 'react-final-form';
import arrayMutators from 'final-form-arrays';

import { createImage, fakeIntl } from '../../../../util/testData';
import { renderWithProviders as render, testingLibrary } from '../../../../util/testHelpers';

import EditListingPhotosForm, { FieldAddImage } from './EditListingPhotosForm';

const { screen, userEvent, act } = testingLibrary;

const noop = () => null;

const listingImageConfig = { aspectWidth: 1, aspectHeight: 1, variantPrefix: 'listing-card' };

const createListingCardImage = id => {
  const image = createImage(id);
  return {
    ...image,
    attributes: {
      ...image.attributes,
      variants: {
        ...image.attributes.variants,
        'listing-card': {
          name: 'listing-card',
          width: 400,
          height: 400,
          url: 'https://picsum.photos/400/400/',
        },
        'listing-card-2x': {
          name: 'listing-card-2x',
          width: 800,
          height: 800,
          url: 'https://picsum.photos/800/800/',
        },
      },
    },
  };
};

const defaultFormProps = {
  intl: fakeIntl,
  dispatch: noop,
  onImageUpload: v => Promise.reject(v),
  onSubmit: v => v,
  saveActionMsg: 'Save photos',
  stripeConnected: false,
  updated: false,
  ready: false,
  updateInProgress: false,
  disabled: false,
  onRemoveImage: noop,
  listingImageConfig,
  allFilesUploadedAndVerified: true,
};

describe('EditListingPhotosForm', () => {
  it('matches snapshot', () => {
    const tree = render(
      <EditListingPhotosForm initialValues={{ country: 'US', images: [] }} {...defaultFormProps} />
    );
    expect(tree.asFragment()).toMatchSnapshot();
  });

  // TODO to test this fully, we would need to check that store's state changes correctly.

  it('Check that FieldAddImage works', async () => {
    const user = userEvent.setup();
    const ACCEPT_IMAGES = 'image/*';
    const onImageUploadHandler = jest.fn();
    render(
      <FinalForm
        onSubmit={noop}
        mutators={{ ...arrayMutators }}
        render={formRenderProps => {
          return (
            <form onSubmit={noop}>
              <FieldAddImage
                id="addImage"
                name="addImage"
                accept={ACCEPT_IMAGES}
                label={<div>label</div>}
                type="file"
                disabled={false}
                formApi={{
                  change: noop,
                  blur: noop,
                }}
                onImageUploadHandler={onImageUploadHandler}
                aspectWidth={1}
                aspectHeight={1}
              />
            </form>
          );
        }}
      />
    );

    // Fill mandatory attributes
    const file = new File(['hello'], './public/static/icons/favicon-16x16.png', {
      type: 'image/png',
    });
    const input = screen.getByLabelText(/label/i);

    await user.upload(input, file);
    expect(onImageUploadHandler).toHaveBeenCalledWith([file]);
    // The input is cleared, so that the same file can be picked again
    expect(input.value).toBe('');
  });

  it('hides add image control when at maxImages limit', async () => {
    // Sortable is loaded via @loadable when there is more than one image.
    // Wrap render in act so that async loadable update does not warn.
    const images = [createListingCardImage('img1'), createListingCardImage('img2')];
    await act(async () => {
      render(
        <EditListingPhotosForm {...defaultFormProps} initialValues={{ images }} maxImages={2} />
      );
    });

    expect(screen.queryByText('EditListingPhotosForm.chooseImage')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save photos' })).toBeEnabled();
  });

  it('disables save and shows error when over maxImages limit', async () => {
    // Sortable is loaded via @loadable when there is more than one image.
    // Wrap render in act so that async loadable update does not warn.
    const images = [
      createListingCardImage('img1'),
      createListingCardImage('img2'),
      createListingCardImage('img3'),
    ];
    await act(async () => {
      render(
        <EditListingPhotosForm {...defaultFormProps} initialValues={{ images }} maxImages={2} />
      );
    });

    expect(screen.queryByText('EditListingPhotosForm.chooseImage')).not.toBeInTheDocument();
    expect(screen.getByText('EditListingPhotosForm.maxImagesExceeded')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save photos' })).toBeDisabled();
  });

  const pngFile = name => new File(['img'], name, { type: 'image/png' });

  it('uploads every image picked at once', async () => {
    const user = userEvent.setup();
    const onImageUpload = jest.fn(() => Promise.resolve());
    render(
      <EditListingPhotosForm
        {...defaultFormProps}
        onImageUpload={onImageUpload}
        initialValues={{ images: [] }}
      />
    );

    const input = screen.getByLabelText(/EditListingPhotosForm.chooseImage/);
    expect(input).toHaveAttribute('multiple');
    await user.upload(input, [pngFile('a.png'), pngFile('b.png'), pngFile('c.png')]);

    expect(onImageUpload).toHaveBeenCalledTimes(3);
    const uploadedNames = onImageUpload.mock.calls.map(([params]) => params.file.name);
    expect(uploadedNames).toEqual(['a.png', 'b.png', 'c.png']);
    const ids = onImageUpload.mock.calls.map(([params]) => params.id);
    expect(new Set(ids).size).toBe(3);
  });

  it('uploads only as many picked images as the limit allows', async () => {
    const user = userEvent.setup();
    const onImageUpload = jest.fn(() => Promise.resolve());
    await act(async () => {
      render(
        <EditListingPhotosForm
          {...defaultFormProps}
          onImageUpload={onImageUpload}
          initialValues={{ images: [createListingCardImage('img1')] }}
          maxImages={3}
        />
      );
    });

    const input = screen.getByLabelText(/EditListingPhotosForm.chooseImage/);
    await user.upload(input, [pngFile('a.png'), pngFile('b.png'), pngFile('c.png')]);

    const uploadedNames = onImageUpload.mock.calls.map(([params]) => params.file.name);
    expect(uploadedNames).toEqual(['a.png', 'b.png']);
  });
});
