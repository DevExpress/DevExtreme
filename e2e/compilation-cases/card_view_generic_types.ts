import CardView from 'devextreme/ui/card_view';
import type { CardInfo, CardTemplateData } from 'devextreme/ui/card_view';

interface Vehicle {
  ID: number;
  Name: string;
}

const renderAnnotatedCard = ({ card }: CardTemplateData<Vehicle, number>): string => `${card.key.toFixed()} ${card.data.Name}`;

new CardView<Vehicle, number>(document.createElement('div'), {
  cardTemplate: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  cardContentTemplate: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  cardFooterTemplate: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  cardCover: {
    imageExpr: 'Image',
    altExpr: 'Name',
    template: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  },
  cardHeader: {
    template: ({ card }) => `${card.key.toFixed()} ${card.data.Name}`,
  },
});

const getFirstFieldText = (card: CardInfo): string => card.fields[0]?.text ?? '';

const renderUntypedCard = ({ card }: CardTemplateData): string => getFirstFieldText(card);

const renderTypedCardWithUntypedHelper = ({ card }: CardTemplateData<Vehicle, number>): string => getFirstFieldText(card);

new CardView(document.createElement('div'), {
  cardTemplate: renderUntypedCard,
  cardCover: {
    imageExpr: 'Image',
    altExpr: 'Name',
    template: renderUntypedCard,
  },
  cardHeader: {
    template: renderUntypedCard,
  },
});
