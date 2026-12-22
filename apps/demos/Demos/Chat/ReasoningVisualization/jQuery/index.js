$(() => {
  const store = [];
  const messages = [];
  let abortController = null;

  DevExpress.localization.loadMessages({
    en: {
      'dxChat-emptyListMessage': 'Chat is Empty',
      'dxChat-emptyListPrompt': 'Click a tile below or ask a question that requires reasoning.',
      'dxChat-textareaPlaceholder': 'Ask AI Assistant...',
    },
  });

  const chatService = new AzureOpenAI({
    dangerouslyAllowBrowser: true,
    deployment,
    endpoint,
    apiVersion,
    apiKey,
  });

  async function getAIResponseStream(input, { onReasoningDelta, onTextDelta, signal }) {
    const params = {
      input,
      instructions: SYSTEM_PROMPT,
      model: deployment,
      max_output_tokens: 3000,
      reasoning: { effort: 'medium', summary: 'auto' },
    };

    const stream = chatService.responses.stream(params, { signal, maxRetries: 0 })
      .on('response.reasoning_summary_text.delta', ({ delta }) => onReasoningDelta(delta))
      .on('response.reasoning_summary_part.done', () => onReasoningDelta('\n\n'))
      .on('response.output_text.delta', ({ delta }) => onTextDelta(delta));

    const response = await stream.finalResponse();

    if (!response.output_text) {
      throw new Error('The model did not return an answer. Try rephrasing your request.');
    }
  }

  function getErrorMessage(err) {
    if (err instanceof Error) return err.message;
    if (typeof err === 'string') return err;
    return 'Unknown error';
  }

  function alertError(message) {
    instance.option({
      alerts: [{
        message,
      }],
    });

    setTimeout(() => {
      instance.option({ alerts: [] });
    }, ALERT_TIMEOUT);
  }

  function setMainButtonToDefault() {
    toolbar.option('items[1].options.disabled', false);
    instance.option({
      sendButtonOptions: {
        action: 'send',
        icon: 'arrowright',
        onClick: null,
      },
    });
  }

  function setMainButtonToStop() {
    toolbar.option('items[1].options.disabled', true);
    instance.option({
      sendButtonOptions: {
        action: 'custom',
        icon: 'stopfilled',
        onClick: stopStreaming,
      },
    });
  }

  function stopStreaming() {
    abortController?.abort();
  }

  async function processMessageSending(message) {
    const assistantId = insertAssistantMessage();
    let reasoning = '';
    let text = '';

    abortController = new AbortController();
    setTimeout(setMainButtonToStop, 0);

    messages.push({ role: 'user', content: message.text });

    try {
      await getAIResponseStream(messages, {
        onReasoningDelta: (delta) => {
          reasoning += delta;
          updateMessage(assistantId, { reasoning: { text: reasoning } });
        },
        onTextDelta: (delta) => {
          text += delta;
          updateMessage(assistantId, { text });
        },
        signal: abortController.signal,
      });

      messages.push({ role: 'assistant', content: text });
    } catch (e) {
      messages.pop();

      if (reasoning || text) {
        updateMessage(assistantId, { reasoning: { isCompleted: true } });
      } else {
        removeMessage(assistantId);
      }

      if (!abortController.signal.aborted) {
        alertError(getErrorMessage(e));
      }
    } finally {
      abortController = null;
      setMainButtonToDefault();
    }
  }

  function insertMessage(message) {
    const id = new DevExpress.data.Guid().toString();

    dataSource.store().push([{ type: 'insert', data: { id, ...message } }]);

    return id;
  }

  function insertAssistantMessage() {
    return insertMessage({
      timestamp: new Date(),
      author: assistant,
      text: '',
      reasoning: {},
    });
  }

  function updateMessage(id, data) {
    dataSource.store().push([{ type: 'update', key: id, data }]);
  }

  function removeMessage(id) {
    dataSource.store().push([{ type: 'remove', key: id }]);
  }

  function convertToHtml(value) {
    const result = unified()
      .use(remarkParse)
      .use(remarkRehype)
      .use(rehypeMinifyWhitespace)
      .use(rehypeStringify)
      .processSync(value)
      .toString();

    return result;
  }

  const customStore = new DevExpress.data.CustomStore({
    key: 'id',
    load: () => {
      const d = $.Deferred();

      setTimeout(() => {
        d.resolve([...store]);
      });

      return d.promise();
    },
    insert: (message) => {
      const d = $.Deferred();

      setTimeout(() => {
        store.push(message);
        d.resolve();
      });

      return d.promise();
    },
  });

  const dataSource = new DevExpress.data.DataSource({
    store: customStore,
    paginate: false,
  });

  function onClearButtonClick() {
    store.length = 0;
    messages.length = 0;
    instance.option({ alerts: [] });
    dataSource.reload();
  }

  function sendMessage(message) {
    insertMessage(message);

    if (!instance.option('alerts').length) {
      processMessageSending(message);
    }
  }

  function createSuggestionCard(card) {
    return $('<button>')
      .attr({ type: 'button' })
      .addClass('chat-suggestion-card')
      .append(
        $('<div>').addClass('chat-suggestion-card-title').text(card.title),
        $('<div>').addClass('chat-suggestion-card-description').text(card.description),
      )
      .on('click', () => {
        sendMessage({
          timestamp: new Date(),
          author: user,
          text: card.prompt,
        });
      });
  }

  const toolbar = $('#dx-ai-chat-toolbar').dxToolbar({
    items: [{
      location: 'before',
      text: 'AI Assistant',
      cssClass: 'ai-chat-title',
    }, {
      location: 'after',
      widget: 'dxButton',
      options: {
        icon: 'clearhistory',
        stylingMode: 'text',
        hint: 'Clear chat',
        onClick: onClearButtonClick,
      },
    }],
  }).dxToolbar('instance');

  const instance = $('#dx-ai-chat').dxChat({
    user,
    height: 710,
    dataSource,
    reloadOnChange: false,
    showAvatar: false,
    showDayHeaders: false,
    speechToTextEnabled: true,
    reasoningOptions: {
      showInMessageTemplate: true,
    },
    onMessageEntered: ({ message }) => {
      sendMessage(message);
    },
    messageTemplate: ({ message }, element) => {
      $('<div>')
        .addClass('chat-messagebubble-text')
        .html(convertToHtml(message.text))
        .appendTo(element);
    },
    emptyViewTemplate: (data) => {
      const $suggestionCards = $('<div>').addClass('chat-suggestion-cards');

      suggestionCards.forEach((card) => {
        $suggestionCards.append(createSuggestionCard(card));
      });

      return $('<div>').append(
        $('<div>').addClass('dx-chat-messagelist-empty-message').text(data.texts.message),
        $('<div>').addClass('dx-chat-messagelist-empty-prompt').text(data.texts.prompt),
        $suggestionCards,
      );
    },
  }).dxChat('instance');
});
