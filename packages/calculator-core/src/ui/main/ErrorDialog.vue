<script setup lang="ts">
import { css } from '@daxfb/styles/css';
import { vstack } from '@daxfb/styles/patterns';
import { PhWarning, PhXCircle } from '@phosphor-icons/vue';
import Accordion from 'primevue/accordion';
import AccordionContent from 'primevue/accordioncontent';
import AccordionHeader from 'primevue/accordionheader';
import AccordionPanel from 'primevue/accordionpanel';
import Dialog from 'primevue/dialog';
import Message from 'primevue/message';
import { ref } from 'vue';

import { getErrorHandler } from '#core/utils/ErrorCollector.js';

const visible = ref(false);
const title = ref('');
const details = ref<string[]>([]);
const isWarning = ref(false);

const { registerErrorHandler } = getErrorHandler();
registerErrorHandler((_errorCollector, _title, _isWarning) => {
    title.value = _title;
    isWarning.value = !!_isWarning;
    visible.value = true;
    details.value = _errorCollector.print();
});
</script>

<template>
    <Dialog v-model:visible="visible" :header="isWarning ? 'Warning' : 'Error'" modal>
        <div :class="vstack({ gap: '3', width: 'full' })">
            <Message :severity="isWarning ? 'warn' : 'error'" :closable="false">
                <template #icon>
                    <PhWarning
                        v-if="isWarning"
                        :class="css({ _light: { color: 'yellow.600' }, _dark: { color: 'yellow.300' } })"
                    />
                    <PhXCircle v-else :class="css({ _light: { color: 'red.600' }, _dark: { color: 'red.300' } })" />
                </template>
                {{ title }}
            </Message>
            <Accordion v-if="details.length">
                <AccordionPanel value="0">
                    <AccordionHeader>Error Details</AccordionHeader>
                    <AccordionContent>
                        <div :class="vstack({ gap: '1' })">
                            <span v-for="(text, index) in details" :key="index">{{ text }}</span>
                        </div>
                    </AccordionContent>
                </AccordionPanel>
            </Accordion>
        </div>
    </Dialog>
</template>
