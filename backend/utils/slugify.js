/**
 * Simple slug generator from a string.
 * e.g. "My Awesome Shop" → "my-awesome-shop"
 */
const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
};

/**
 * Generate a unique slug. Appends a short random suffix if needed.
 */
export const generateUniqueSlug = async (Model, baseText, field = 'slug') => {
  let slug = slugify(baseText);
  let exists = await Model.findOne({ [field]: slug });
  let counter = 1;

  while (exists) {
    slug = `${slugify(baseText)}-${counter}`;
    exists = await Model.findOne({ [field]: slug });
    counter += 1;
  }

  return slug;
};

export default slugify;
