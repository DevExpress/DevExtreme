$(() => {
  const store = [];
  const messages = [];
  let abortController = null;

  DevExpress.localization.loadMessages({
    en: {
      'dxChat-emptyListMessage': 'Chat is Empty',
      'dxChat-emptyListPrompt':
        'AI Assistant is ready to answer your questions.',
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

  function createDelayedRenderer({ delay = 20, onRender }) {
    let queue = [];
    let rendering = false;
    let idleResolve = null;

    function notifyIdle() {
      idleResolve?.();
      idleResolve = null;
    }

    function processQueue() {
      if (!queue.length) {
        rendering = false;
        notifyIdle();

        return;
      }

      rendering = true;
      const chunk = queue.shift();
      onRender(chunk);

      setTimeout(processQueue, delay);
    }

    function pushChunk(chunk) {
      queue.push(chunk);

      if (!rendering) {
        processQueue();
      }
    }

    function stop() {
      queue = [];
      rendering = false;
      notifyIdle();
    }

    function waitForIdle() {
      if (!rendering) {
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        idleResolve = resolve;
      });
    }

    return { pushChunk, stop, waitForIdle };
  }

  async function getAIResponseStream(messages, { onAborted, onDelta, onError, signal }) {
    const params = {
      messages,
      model: deployment,
      max_completion_tokens: 1000,
      reasoning_effort: 'none',
      stream: true,
    };

    try {
      const stream = await chatService.chat.completions.create(params, {
        signal,
        maxRetries: 0,
      });

      // eslint-disable-next-line no-restricted-syntax
      for await (const event of stream) {
        const delta = event.choices?.[0]?.delta?.content;
        if (delta) {
          onDelta(delta);
        }
      }

      if (signal.aborted) {
        onAborted();
      }
    } catch (e) {
      onError?.(e);
      throw e;
    }
  }

  function getErrorMessage(err) {
    if (err instanceof Error) return err.message;
    if (typeof err === 'string') return err;
    return 'Unknown error';
  }

  function alertError(message) {
    instance.option({
      alerts: [
        {
          message,
        },
      ],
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
    if (abortController) {
      abortController.abort();
      setMainButtonToDefault();
    }
  }

  async function processMessageSending(message) {
    abortController = new AbortController();
    setTimeout(setMainButtonToStop, 0);

    messages.push({ role: 'user', content: message.text });
    instance.option({ typingUsers: [assistant] });

    let assistantId;
    let buffer = '';
    let typingCleared = false;

    const delayedRenderer = createDelayedRenderer({ onRender: (chunk) => {
      if (!typingCleared) {
        instance.option({ typingUsers: [] });
        typingCleared = true;
      }

      if (!assistantId) {
        assistantId = insertAssistantPlaceholder();
      }

      buffer += chunk;

      updateMessageText(assistantId, buffer);
    } });

    const onAborted = () => {
      delayedRenderer.stop();
    };

    abortController.signal.addEventListener('abort', delayedRenderer.stop);

    try {
      await getAIResponseStream(messages, {
        onAborted,
        onDelta: delayedRenderer.pushChunk,
        signal: abortController.signal,
      });

      await delayedRenderer.waitForIdle();

      instance.option({ typingUsers: [] });
      messages.push({ role: 'assistant', content: buffer });
    } catch (e) {
      delayedRenderer.stop();
      instance.option({ typingUsers: [] });

      messages.pop();

      if (!abortController?.signal.aborted) {
        if (assistantId) {
          updateMessageText(assistantId, '');
        }
        alertError(getErrorMessage(e));
      }
    } finally {
      abortController = null;
      setMainButtonToDefault();
    }
  }

  function insertAssistantPlaceholder() {
    const id = Date.now();

    dataSource.store().push([
      {
        type: 'insert',
        data: {
          id,
          timestamp: new Date(),
          author: assistant,
          text: '',
        },
      },
    ]);

    return id;
  }

  function updateMessageText(id, text) {
    dataSource.store().push([
      {
        type: 'update',
        key: id,
        data: { text },
      },
    ]);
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

  function renderMessageContent(message, element) {
    $('<div>')
      .addClass('chat-messagebubble-text')
      .html(convertToHtml(message.text))
      .appendTo(element);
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
    instance.option({ alerts: [], typingUsers: [] });
    dataSource.reload();
  }

  function sendSuggestion(prompt) {
    const message = {
      id: Date.now(),
      timestamp: new Date(),
      author: user,
      text: prompt,
    };

    dataSource.store().push([{ type: 'insert', data: message }]);

    if (!instance.option('alerts').length) {
      processMessageSending(message);
    }
  }

  function createSuggestionCard(card) {
    return $('<button>')
      .attr({
        type: 'button',
        tabindex: 0,
      })
      .addClass('chat-suggestion-card')
      .append(
        $('<div>').addClass('chat-suggestion-card-title').text(card.title),
        $('<div>').addClass('chat-suggestion-card-prompt').text(card.description),
      )
      .on('click', (e) => {
        sendSuggestion(card.prompt, e);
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

  const instance = $('#dx-ai-chat')
    .dxChat({
      user,
      height: 710,
      dataSource,
      reloadOnChange: false,
      showAvatar: false,
      showDayHeaders: false,
      speechToTextEnabled: true,
      sendButtonOptions: {
        action: 'send',
      },
      onMessageEntered: (e) => {
        const { message } = e;

        dataSource
          .store()
          .push([{ type: 'insert', data: { id: Date.now(), ...message } }]);

        if (!instance.option('alerts').length) {
          processMessageSending(message);
        }
      },
      messageTemplate: (data, element) => {
        const { message } = data;

        renderMessageContent(message, element);
      },
      emptyViewTemplate(data) {
        const $suggestionCards = $('<div>').addClass('chat-suggestion-cards');

        suggestionCards.forEach((card) => {
          $suggestionCards.append(createSuggestionCard(card));
        });

        return $('<div>')
          .append(
            $('<div>').addClass('dx-chat-messagelist-empty-message').text(data.texts.message),
            $('<div>').addClass('dx-chat-messagelist-empty-prompt').text(data.texts.prompt),
            $suggestionCards,
          );
      },
    })
    .dxChat('instance');
});
