const StockedRepository = require('./stockedRepository');
const Product = require('../models/Product');

class ProductRepository extends StockedRepository {
  // Names of the phones on sale, from which the chatbot learns the models customers may name.
  activeNames() {
    return this.model.distinct('name', { status: 'active', isDeleted: false });
  }
}

module.exports = new ProductRepository(Product);
