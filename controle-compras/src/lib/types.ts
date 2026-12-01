export interface Product {
  id: string;
  name: string;
  /** Preço unitário em texto decimal canônico (ex.: "12.5"). */
  price: string;
  /** Quantidade em texto decimal canônico (ex.: "2.5"). */
  quantity: string;
}

export interface Purchase {
  products: Product[];
  /** Percentual de desconto em texto decimal canônico (ex.: "20", "12.5"). */
  percent: string;
}
